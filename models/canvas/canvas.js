import axios from 'axios'
import { join } from 'path'
import { logger, segment } from '#lib'
import { Version } from '#components'
import { getProxyAgents } from '../utils/request.js'

export const canvasPKG = await (async () => {
  try {
    const pkg = await import('@napi-rs/canvas')
    const { GlobalFonts } = pkg
    const basePath = join(Version.pluginPath, 'resources', 'common', 'font')
    const normalFontPath = join(basePath, 'MiSans-Normal.ttf')
    const boldFontPath = join(basePath, 'MiSans-Bold.ttf')
    GlobalFonts.registerFromPath(normalFontPath, 'MiSans')
    GlobalFonts.registerFromPath(boldFontPath, 'Bold')
    return pkg
  } catch (error) {
    return null
  }
})()

export const hasCanvas = !!canvasPKG

const imageConcurrency = 8
const renderTimes = new WeakMap()

// 轻量图片缓存：群聊高频重复封面/头像直接复用内存 Buffer，降低国内代理带宽和渲染耗时。
const imageCache = new Map()
const imageCacheMaxItems = 128
const imageCacheMaxBytes = 16 * 1024 * 1024
const imageCacheTtlMs = 30 * 60 * 1000
let imageCacheBytes = 0

function getCachedBuffer (url) {
  const entry = imageCache.get(url)
  if (!entry) return null
  if (entry.expiresAt <= Date.now()) {
    imageCache.delete(url)
    imageCacheBytes -= entry.size
    return null
  }
  // 刷新 LRU 顺序
  imageCache.delete(url)
  imageCache.set(url, entry)
  return entry.buffer
}

function setCachedBuffer (url, buffer) {
  const size = buffer?.byteLength || 0
  if (!size || size > 2 * 1024 * 1024) return
  if (imageCache.has(url)) {
    imageCacheBytes -= imageCache.get(url).size
    imageCache.delete(url)
  }
  while (imageCache.size >= imageCacheMaxItems || imageCacheBytes + size > imageCacheMaxBytes) {
    const oldestKey = imageCache.keys().next().value
    if (oldestKey === undefined) break
    imageCacheBytes -= imageCache.get(oldestKey).size
    imageCache.delete(oldestKey)
  }
  imageCache.set(url, { buffer, size, expiresAt: Date.now() + imageCacheTtlMs })
  imageCacheBytes += size
}

async function fetchImageBuffer (url, signal) {
  const cached = getCachedBuffer(url)
  if (cached) return cached
  const reqConfig = {
    responseType: 'arraybuffer',
    timeout: 5000,
    maxContentLength: 16 * 1024 * 1024,
    signal,
    ...getProxyAgents()
  }
  try {
    const data = (await axios.get(url, reqConfig)).data
    const buffer = Buffer.isBuffer(data) ? data : Buffer.from(data)
    setCachedBuffer(url, buffer)
    return buffer
  } catch (error) {
    if (!signal?.aborted && url.startsWith('https://shared.akamai.steamstatic.com/')) {
      const backup = url.replace('shared.akamai.steamstatic.com', 'shared.fastly.steamstatic.com')
      const data = (await axios.get(backup, reqConfig)).data
      const buffer = Buffer.isBuffer(data) ? data : Buffer.from(data)
      setCachedBuffer(url, buffer)
      return buffer
    }
    throw error
  }
}

/**
 * 加载图片
 * @param {any} source
 * @param {import('@napi-rs/canvas').LoadImageOptions} options
 * @param {AbortSignal} [signal] 整批图片共用的请求截止时间
 * @returns {Promise<import('@napi-rs/canvas').Image>}
 */
export const loadImage = async (source, options = {}, signal) => {
  try {
    if (source?.startsWith?.('http')) {
      const buffer = await fetchImageBuffer(source, signal)
      return await canvasPKG.loadImage(buffer, options)
    } else {
      return await canvasPKG.loadImage(source, options)
    }
  } catch {
    return null
  }
}

function drawSlot (ctx, image, { x, y, width, height, radius }) {
  if (!image) return
  if (!radius) return ctx.drawImage(image, x, y, width, height)
  ctx.save()
  try {
    ctx.beginPath()
    ctx.roundRect(x, y, width, height, radius)
    ctx.clip()
    ctx.drawImage(image, x, y, width, height)
  } finally {
    ctx.restore()
  }
}

// 共享迭代器限制并发。解码后立即绘制，加载失败时自定义绘制函数可补上占位图。
export async function drawImages (ctx, slots, draw = drawSlot, signal) {
  const queue = slots.values()
  async function worker () {
    for (const slot of queue) {
      const image = slot.source && !signal?.aborted ? await loadImage(slot.source, {}, signal) : null
      draw(ctx, image, slot)
    }
  }
  await Promise.all(Array.from({ length: Math.min(slots.length, imageConcurrency) }, worker))
}

export function createCanvas (width, height) {
  if (!hasCanvas) throw new Error('请先pnpm i 安装依赖')
  const canvas = canvasPKG.createCanvas(width, height)
  const ctx = canvas.getContext('2d')
  const timer = setTimeout(() => logger.error('[图片生成][canvas] 超时 30000ms'), 30000).unref()
  renderTimes.set(canvas, { start: Date.now(), timer })
  return { ctx, canvas }
}

/**
 * 转换成可发送的图片
 * @param {import('@napi-rs/canvas').Canvas} canvas
 * @returns
 */
export async function toImage (canvas) {
  const { start, timer } = renderTimes.get(canvas)
  try {
    const buffer = await canvas.encode('jpeg')
    logger.info(`[图片生成][canvas] ${(buffer.length / 1024).toFixed(2)}KB ${Date.now() - start}ms`)
    return segment.image(Version.BotName === 'Karin' ? `base64://${buffer.toString('base64')}` : buffer)
  } finally {
    clearTimeout(timer)
    renderTimes.delete(canvas)
  }
}

/**
 * 缩短文本
 * @param {import('@napi-rs/canvas').SKRSContext2D} ctx
 * @param {string} text
 * @param {number} maxWidth
 * @param {string} replace
 */
export function shortenText (ctx, text, maxWidth, replace = '...') {
  if (!text) return ''
  if (ctx.measureText(text).width < maxWidth) return text
  maxWidth -= ctx.measureText(replace).width
  while (ctx.measureText(text).width > maxWidth) {
    text = text.slice(0, -1)
  }
  return text + replace
}

export function drawBackgroundColor (ctx, color, x, y, width, height, radius) {
  ctx.beginPath()
  const backgroundX = x - 5
  const backgroundY = y - 20
  const backgroundWidth = width + 2
  const backgroundHeight = height + 5
  ctx.fillStyle = color
  ctx.moveTo(backgroundX + radius, backgroundY)
  ctx.arcTo(backgroundX + backgroundWidth, backgroundY, backgroundX + backgroundWidth, backgroundY + backgroundHeight, radius)
  ctx.arcTo(backgroundX + backgroundWidth, backgroundY + backgroundHeight, backgroundX, backgroundY + backgroundHeight, radius)
  ctx.arcTo(backgroundX, backgroundY + backgroundHeight, backgroundX, backgroundY, radius)
  ctx.arcTo(backgroundX, backgroundY, backgroundX + backgroundWidth, backgroundY, radius)
  ctx.closePath()
  ctx.fill()
}
