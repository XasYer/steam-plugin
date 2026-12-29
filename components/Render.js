import { findTemplate, isThemeImage, renderOverride } from './dlc/templates.js'
import { pages } from '../models/pictures/pages.js'
import { sheetLayout } from '../models/pictures/sheet.js'
import { join } from 'path'
import { logger, puppeteer } from '#lib'
import { canvas, utils } from '#models'
import { Version, Config } from '#components'

function scale (pct = 1) {
  const ratio = Math.min(2, Math.max(0.5, Config.other.renderScale / 100))
  return `style=transform:scale(${pct * ratio})`
}

async function within (signal, run) {
  signal.throwIfAborted()
  let cancel
  const stop = new Promise((resolve, reject) => {
    cancel = () => reject(signal.reason)
    signal.addEventListener('abort', cancel, { once: true })
  })
  try {
    return await Promise.race([run(), stop])
  } finally {
    signal.removeEventListener('abort', cancel)
  }
}

const Render = {
  async render (path, params = {}, options = {}) {
    path = path.replace(/\.html$/, '')
    const theme = !options.draw && findTemplate(path, params)
    if (!theme && path === 'info/index') return canvas.info.render(params)

    // 布局、浏览器和回退绘制共享一个截止时间，不重复等待两轮超时。
    const deadline = Math.min(Date.now() + 30000, options.deadline ?? Infinity)
    const timer = AbortSignal.timeout(Math.max(1, deadline - Date.now()))
    const signal = options.signal ? AbortSignal.any([timer, options.signal]) : timer
    try {
      return await within(signal, () => renderTemplate(path, params, options, signal, deadline, theme))
    } catch (error) {
      if (options.theme) throw error
      if (!options.signal?.aborted) logger.error('图片生成失败', path, error)
      return Config.tips.makeImageFailedTips
    }
  }
}

async function renderTemplate (path, params, options, signal, deadline, theme) {
  if (path === 'info/index') {
    const image = await renderOverride(theme, params, signal, deadline)
    signal.throwIfAborted()
    return image || canvas.info.render(params)
  }
  const page = pages.get(path)
  const builtin = !params.tplFile && !options.draw
  let data
  let extra
  if (builtin && page?.panel) {
    if (theme) extra = page.expose?.(params)
    const sheet = await page.panel(params, Config.other, utils.steam)
    path = 'common/sheet'
    data = sheetData(sheet)
  } else if (path === 'common/sheet') {
    data = sheetData(params.sheet, params)
  } else {
    data = page?.prepare ? await page.prepare(params, utils.steam) : { ...params }
    if (page?.layout) {
      const config = Config.other
      data.layout = page.layout(data, config.renderScale, config)
    }
  }
  if (theme) {
    const image = await renderOverride(theme, extra ? { ...extra, ...data } : data, signal, deadline)
    signal.throwIfAborted()
    if (image) return image
  }
  if (builtin && page?.sheet) {
    path = 'common/sheet'
    data = sheetData(page.sheet(data))
  }
  return renderImage(path, data, options, signal, deadline)
}

function sheetData (sheet, params) {
  return { ...params, sheet, layout: sheetLayout(sheet, Config.other.renderScale) }
}

function browserParams (path, data, timeout) {
  const browserData = {
    tplFile: `${Version.pluginPath}/resources/${path}.html`,
    pluResPath: `${Version.pluginPath}/resources/`,
    saveId: path.split('/').pop(),
    imgType: 'jpeg',
    defaultLayout: join(Version.pluginPath, 'resources', 'common', 'layout', 'default.html'),
    sys: {
      scale: scale(data.scale || 1),
      copyright: data.copyright || `Created By <span class="version"> ${Version.BotName} v${Version.BotVersion} </span> & <span class="version"> ${Version.pluginName} v${Version.pluginVersion} </span>`
    },
    ...data,
    pageGotoParams: { waitUntil: 'load', ...data.pageGotoParams, timeout }
  }
  if (path === 'common/sheet') browserData.saveId = data.sheet.name
  return browserData
}

async function renderImage (path, data, options, signal, deadline) {
  const sheet = path === 'common/sheet'
  const { draw } = options
  const canDraw = sheet ? canvas.hasCanvas : typeof draw === 'function'
  const drawImage = () => {
    signal.throwIfAborted()
    if (!sheet) return draw(signal)
    // 留出编码时间。只在下载阶段使用较短的截止时间。
    const time = Math.max(1, Math.min(12000, deadline - Date.now() - 1000))
    const images = AbortSignal.any([signal, AbortSignal.timeout(time)])
    return canvas.sheet.render(data.layout, images)
  }
  if (canDraw && (Config.other.renderType == 2 || options.canvasOnly)) return drawImage()
  // 主题与原版的剩余时间可能不足 12 秒，按比例分配浏览器与 Canvas 的时间。
  const remaining = deadline - Date.now()
  const timeout = Math.max(1, remaining - (canDraw ? Math.min(12000, Math.ceil(remaining * 0.4)) : 0))
  const browser = AbortSignal.any([signal, AbortSignal.timeout(timeout)])
  const browserData = browserParams(path, data, timeout)
  try {
    const img = await within(browser, () => puppeteer.screenshot(`${Version.pluginName}/${path}`, browserData))
    if (options.theme ? isThemeImage(img) : img && img !== Config.tips.makeImageFailedTips) return img
  } catch (error) {
    if (options.theme && !canDraw) throw error
    if (!signal.aborted) logger.warn('Puppeteer 渲染失败', path, options.theme ? '改用主题 Canvas 模板' : error)
  }
  if (!canDraw || signal.aborted) return Config.tips.makeImageFailedTips
  logger.warn('使用 Canvas 回退渲染', path)
  return drawImage()
}

export default Render
