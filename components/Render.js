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
  async render (path, params, options = {}) {
    path = path.replace(/\.html$/, '')
    if (path === 'info/index') return canvas.info.render(params)

    // 布局、浏览器和回退绘制共享一个截止时间，不重复等待两轮超时。
    const deadline = Date.now() + 30000
    const timer = AbortSignal.timeout(30000)
    const signal = options.signal ? AbortSignal.any([timer, options.signal]) : timer
    try {
      return await within(signal, () => renderTemplate(path, params, options, signal, deadline))
    } catch (error) {
      if (!options.signal?.aborted) logger.error('图片生成失败', path, error)
      return Config.tips.makeImageFailedTips
    }
  }
}

async function renderTemplate (path, params, options, signal, deadline) {
  let draw = options.draw
  // 保留旧模板调用方式。先生成纯展示数据，配置对象和敏感字段不进入截图参数。
  if (panels.has(path) && !params.tplFile && !draw) {
    params = { sheet: await panels.get(path)(params) }
    path = 'common/sheet'
  }
  const layoutPath = join(Version.pluginPath, 'resources', 'common', 'layout')
  const data = {
    tplFile: `${Version.pluginPath}/resources/${path}.html`,
    pluResPath: `${Version.pluginPath}/resources/`,
    saveId: path.split('/').pop(),
    imgType: 'jpeg',
    defaultLayout: join(layoutPath, 'default.html'),
    sys: {
      scale: scale(params.scale || 1),
      copyright: params.copyright || `Created By <span class="version"> ${Version.BotName} v${Version.BotVersion} </span> & <span class="version"> ${Version.pluginName} v${Version.pluginVersion} </span>`
    },
    pageGotoParams: {
      // waitUntil: 'networkidle0' // +0.5s
      waitUntil: 'load'
    },
    ...params
  }
  if (path === 'common/sheet') {
    data.layout = sheetLayout(params.sheet, Config.other.renderScale)
    data.saveId = params.sheet.name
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
    data.layout = recentLayout({ ...params, games }, Config.other.renderScale)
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
  const timeout = Math.max(1, deadline - Date.now() - (canDraw ? 12000 : 0))
  const browser = AbortSignal.any([signal, AbortSignal.timeout(timeout)])
  data.pageGotoParams = { ...data.pageGotoParams, timeout }
  try {
    const img = await within(browser, () => puppeteer.screenshot(`${Version.pluginName}/${path}`, data))
    if (img && img !== Config.tips.makeImageFailedTips) return img
  } catch (error) {
    if (!signal.aborted) logger.warn('Puppeteer 渲染失败', path, error)
  }
  if (!canDraw || signal.aborted) return Config.tips.makeImageFailedTips
  logger.warn('使用 Canvas 回退渲染', path)
  return drawImage()
}

export default Render
