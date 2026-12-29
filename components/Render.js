import { findTemplate, isThemeImage, renderOverride } from './dlc/templates.js'
import { pushLayout } from '../models/pushLayout.js'
import { sheetLayout } from '../models/pictures/sheet.js'
import { helpSheet } from '../models/pictures/help.js'
import { settingsSheet } from '../models/pictures/settings.js'
import { versionSheet } from '../models/pictures/version.js'
import { posterSheet } from '../models/pictures/posters.js'
import { listSheet } from '../models/pictures/list.js'
import { groupLayout } from '../models/groupLayout.js'
import { recentLayout } from '../models/recentLayout.js'
import { wishlistLayout } from '../models/wishlistLayout.js'
import { storeLayout } from '../models/storeLayout.js'
import { chartsLayout } from '../models/chartsLayout.js'
import { discountsLayout } from '../models/discountsLayout.js'
import { achievementLayout } from '../models/achievementLayout.js'
import { displayLimit, gridColumns, gridRows } from '../models/gridColumns.js'
import { join } from 'path'
import { logger, puppeteer } from '#lib'
import { canvas, utils } from '#models'
import { Version, Config } from '#components'

const panels = new Map([
  ['help/index', data => helpSheet(data.helpGroup)],
  ['setting/index', settingsSheet],
  ['help/version-info', versionSheet],
  ['inventory/image', posterSheet],
  ['inventory/index', prepareList]
])

const hours = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

function scale (pct = 1) {
  const scale = Math.min(2, Math.max(0.5, Config.other.renderScale / 100))
  pct = pct * scale
  return `style=transform:scale(${pct})`
}

async function prepareGames (games, schinese) {
  const infos = schinese ? await utils.steam.getGameSchineseInfo(games.map(g => g.appid)) : {}
  return games.map(game => {
    const info = infos[game.appid]
    const item = { ...game }
    if (info?.name) item.name = info.name
    if (!item.noImg && (!item.image || info?.name)) {
      item.image = utils.steam.getHeaderImgUrlByAppid(item.appid, 'apps', info?.header)
    }
    return item
  })
}

async function prepareList ({ data, schinese }) {
  const limit = displayLimit(Config.other.hiddenLength)
  const groups = data.map(item => {
    const games = item.games || []
    return { ...item, games: games.slice(0, limit), hidden: Math.max(0, games.length - limit) }
  })
  // 多个分区只查一次中文名，并且不请求被隐藏的游戏。
  const visible = await prepareGames(groups.flatMap(group => group.games), schinese)
  let start = 0
  for (const group of groups) {
    group.games = visible.slice(start, start + group.games.length)
    start += group.games.length
  }
  return listSheet(groups)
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
  let draw = options.draw
  let extra
  // 保留旧模板调用方式。先生成纯展示数据，配置对象和敏感字段不进入截图参数。
  if (panels.has(path) && !params.tplFile && !draw) {
    if (theme && path === 'help/index') {
      // 只暴露已通过权限和模块过滤的条目，去掉可能包含其他指令的合并文案。
      extra = { helpGroup: params.helpGroup.map(group => ({
        ...group, list: group.list.map(({ title, desc }) => ({ title, desc }))
      })) }
    } else if (theme && path === 'inventory/image') {
      extra = params
    }
    params = { sheet: await panels.get(path)(params) }
    path = 'common/sheet'
  }
  const data = { ...params }
  if (path === 'common/sheet') {
    data.layout = sheetLayout(params.sheet, Config.other.renderScale)
    draw = images => canvas.sheet.render(data.layout, images)
  } else if (path === 'achievement/index') {
    data.layout = achievementLayout(params, Config.other.hiddenLength, Config.other.renderScale)
    draw = images => canvas.achievement.render(data.layout, images)
  } else if (path === 'discounts/index') {
    data.layout = discountsLayout(params, Config.other.renderScale)
    draw = images => canvas.discounts.render(data.layout, images)
  } else if (path === 'charts/index') {
    data.layout = chartsLayout(params, Config.other.renderScale, Config.other.countryCode)
    draw = images => canvas.charts.render(data.layout, images)
  } else if (path === 'store/index') {
    data.layout = storeLayout(params, Config.other.renderScale)
    draw = images => canvas.store.render(data.layout, images)
  } else if (path === 'group/index') {
    data.layout = groupLayout(params.page, Config.other.renderScale)
    draw = images => canvas.group.render(params.page, data.layout, images)
  } else if (path === 'push/index') {
    data.layout = pushLayout(params.card, Config.other.renderScale)
    draw = images => canvas.push.render(params.card, data.layout, images)
  } else if (path === 'inventory/wishlist') {
    data.layout = wishlistLayout(params, Config.other.renderScale)
    draw = images => canvas.wishlist.render(params, data.layout, images)
  } else if (path === 'inventory/recent') {
    const games = await prepareGames(params.games, true)
    data.games = games
    data.layout = recentLayout(data, Config.other.renderScale)
    draw = images => canvas.recent.render(params, data.layout, images)
  } else if (path === 'inventory/gallery') {
    const games = await prepareGames(params.games, true)
    const columns = gridColumns(games.length)
    const hidden = params.count - games.length
    const gallery = {
      ...params, games, columns, hidden,
      title: params.title || '的游戏库',
      order: (params.order || '按累计时长排列') + (hidden ? `  ·  已隐藏 ${hidden} 款` : '')
    }
    draw = images => canvas.gallery.render(gallery, columns, images)
    Object.assign(data, gallery)
    if (!data.summary) {
      data.playtimeForever = hours.format(params.playtimeForever / 60)
      data.playtime2weeks = hours.format(params.playtime2weeks / 60)
    }
    data.games = games.map((game, index) => ({
      ...game,
      rank: String(index + 1).padStart(2, '0'),
      hours: hours.format((game.playtime_forever || 0) / 60),
      recent: game.playtime_2weeks ? hours.format(game.playtime_2weeks / 60) : '',
      fallback: utils.steam.getHeaderImgUrlByAppid(game.appid)
    }))
    data.rows = gridRows(data.games, columns)
  }
  if (theme) {
    const image = await renderOverride(theme, extra ? { ...extra, ...data } : data, signal, deadline)
    signal.throwIfAborted()
    if (image) return image
  }
  const canDraw = typeof draw === 'function' && (draw === options.draw || canvas.hasCanvas)
  const drawImage = () => {
    signal.throwIfAborted()
    if (draw === options.draw) return draw(signal)
    // 留出编码时间。只在下载阶段使用较短的截止时间。
    const time = Math.max(1, Math.min(12000, deadline - Date.now() - 1000))
    const images = AbortSignal.any([signal, AbortSignal.timeout(time)])
    return draw(images)
  }
  if (canDraw && (Config.other.renderType == 2 || options.canvasOnly)) return drawImage()
  // 主题与原版的剩余时间可能不足 12 秒，按比例分配浏览器与 Canvas 的时间。
  const remaining = deadline - Date.now()
  const timeout = Math.max(1, remaining - (canDraw ? Math.min(12000, Math.ceil(remaining * 0.4)) : 0))
  const browser = AbortSignal.any([signal, AbortSignal.timeout(timeout)])
  const browserData = {
    tplFile: `${Version.pluginPath}/resources/${path}.html`,
    pluResPath: `${Version.pluginPath}/resources/`,
    saveId: path.split('/').pop(),
    imgType: 'jpeg',
    defaultLayout: join(Version.pluginPath, 'resources', 'common', 'layout', 'default.html'),
    sys: {
      scale: scale(params.scale || 1),
      copyright: params.copyright || `Created By <span class="version"> ${Version.BotName} v${Version.BotVersion} </span> & <span class="version"> ${Version.pluginName} v${Version.pluginVersion} </span>`
    },
    ...data,
    pageGotoParams: { waitUntil: 'load', ...data.pageGotoParams, timeout }
  }
  if (path === 'common/sheet') browserData.saveId = params.sheet.name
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
