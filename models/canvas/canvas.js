import { imageSource } from '../../lib/image.js'
import { remoteImage } from './images.js'
import { join } from 'path'
import { logger, segment } from '#lib'
import { Version } from '#components'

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
      return await remoteImage(source, options, signal, canvasPKG.loadImage)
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
  signal ??= AbortSignal.timeout(12000)
  const queue = slots.values()
  async function worker () {
    for (const slot of queue) {
      let image = slot.source && !signal?.aborted ? await loadImage(slot.source, {}, signal) : null
      if (!image && slot.fallback && slot.fallback !== slot.source && !signal?.aborted) {
        image = await loadImage(slot.fallback, {}, signal)
      }
      draw(ctx, image, slot)
    }
  }
  await Promise.all(Array.from({ length: Math.min(slots.length, imageConcurrency) }, worker))
}

// 计时器覆盖绘制和编码，任何阶段失败都及时清理，避免稍后误报超时。
export async function renderCanvas (width, height, paint) {
  if (!hasCanvas) throw new Error('请先pnpm i 安装依赖')
  const canvas = canvasPKG.createCanvas(width, height)
  const start = Date.now()
  const timer = setTimeout(() => logger.error('[图片生成][canvas] 超时 30000ms'), 30000).unref()
  try {
    await paint(canvas.getContext('2d'))
    const buffer = await canvas.encode('jpeg')
    logger.info(`[图片生成][canvas] ${(buffer.length / 1024).toFixed(2)}KB ${Date.now() - start}ms`)
    return segment.image(imageSource(buffer))
  } finally {
    clearTimeout(timer)
  }
}

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

/**
 * 只对放不下的文本做二分查找。按字素边界截取，避免拆开组合表情和带重音的字母。
 * @param {import('@napi-rs/canvas').SKRSContext2D} ctx
 * @param {string} text
 * @param {number} maxWidth
 * @param {string} replace
 */
export function shortenText (ctx, text, maxWidth, replace = '...') {
  if (!text) return ''
  if (ctx.measureText(text).width <= maxWidth) return text
  if (ctx.measureText(replace).width > maxWidth) return ''
  const offsets = Array.from(graphemes.segment(text), part => part.index)
  let lo = 0
  let hi = offsets.length - 1
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    const candidate = text.slice(0, offsets[mid]) + replace
    if (ctx.measureText(candidate).width <= maxWidth) lo = mid
    else hi = mid - 1
  }
  return text.slice(0, offsets[lo]) + replace
}
