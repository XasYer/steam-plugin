import { pushLayout } from '../models/pushLayout.js'
import { groupLayout } from '../models/groupLayout.js'
import { recentLayout } from '../models/recentLayout.js'
import { wishlistLayout } from '../models/wishlistLayout.js'
import { displayLimit, gridColumns, gridRows } from '../models/gridColumns.js'
import { join } from 'path'
import { logger, puppeteer } from '#lib'
import { canvas, utils } from '#models'
import { Version, Config } from '#components'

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

const Render = {
  async render (path, params) {
    path = path.replace(/.html$/, '')
    if (path === 'info/index') return canvas.info.render(params)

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
    let fallbackCanvas = null
    if (path === 'group/index') {
      data.layout = groupLayout(params.page, Config.other.renderScale)
      if (Config.other.renderType == 2) return canvas.group.render(params.page, data.layout)
      fallbackCanvas = () => canvas.group.render(params.page, data.layout)
    } else if (path === 'push/index') {
      data.layout = pushLayout(params.card, Config.other.renderScale)
      if (Config.other.renderType == 2) return canvas.push.render(params.card, data.layout)
      fallbackCanvas = () => canvas.push.render(params.card, data.layout)
    } else if (path === 'inventory/wishlist') {
      data.layout = wishlistLayout(params, Config.other.renderScale)
      if (Config.other.renderType == 2) return canvas.wishlist.render(params, data.layout)
      fallbackCanvas = () => canvas.wishlist.render(params, data.layout)
    } else if (path === 'inventory/recent') {
      const games = await prepareGames(params.games, true)
      data.layout = recentLayout({ ...params, games }, Config.other.renderScale)
      if (Config.other.renderType == 2) return canvas.recent.render(params, data.layout)
      fallbackCanvas = () => canvas.recent.render(params, data.layout)
    } else if (path === 'report/index') {
      const sections = await Promise.all((params.sections || []).map(async section => {
        const items = section.items || []
        const prepared = section.layout === 'rows'
          ? items.map(item => ({
            ...item,
            image: item.noImg ? '' : (item.image || (item.appid ? utils.steam.getHeaderImgUrlByAppid(item.appid) : '')),
            fallback: item.appid ? utils.steam.getHeaderImgUrlByAppid(item.appid) : ''
          }))
          : (await prepareGames(items, params.schinese)).map(item => ({
            ...item,
            fallback: item.appid ? utils.steam.getHeaderImgUrlByAppid(item.appid) : ''
          }))
        return { ...section, items: prepared }
      }))
      const maxCards = Math.max(0, ...sections.filter(s => s.layout !== 'rows').map(s => s.items.length))
      const columns = maxCards ? Math.min(3, gridColumns(maxCards)) : Math.min(3, Math.max(2, Math.trunc(Config.other.itemLength) || 3))
      const reportData = { ...params, sections }
      if (Config.other.renderType == 2) return canvas.report.render(reportData, columns)
      data.sections = sections
      data.columns = columns
      data.width = columns * 260 + 45
      fallbackCanvas = () => canvas.report.render(reportData, columns)
    } else if (path === 'inventory/gallery') {
      const games = await prepareGames(params.games, true)
      const columns = gridColumns(games.length)
      const hidden = params.count - games.length
      const gallery = {
        ...params, games, columns, hidden,
        title: params.title || '的游戏库',
        order: (params.order || '按累计时长排列') + (hidden ? `  ·  已隐藏 ${hidden} 款` : '')
      }
      if (Config.other.renderType == 2) {
        return canvas.gallery.render(gallery, columns)
      }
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
      fallbackCanvas = () => canvas.gallery.render(gallery, columns)
    } else if (path === 'inventory/image') {
      data.columns = gridColumns(params.data.length)
    } else if (path === 'inventory/index') {
      const limit = displayLimit(Config.other.hiddenLength)
      data.data = await Promise.all(params.data.map(async item => {
        const desc = Array.isArray(item.desc) ? [...item.desc] : [item.desc].filter(Boolean)
        const list = item.games || []
        if (list.length > limit) desc.push(`太多辣 ! 已隐藏${list.length - limit}个项目`)
        const games = await prepareGames(list.slice(0, limit), params.schinese)
        return { ...item, desc, games }
      }))
      const columns = gridColumns(Math.max(0, ...data.data.map(item => item.games.length)))
      if (Config.other.renderType == 2) {
        return canvas.inventory.render(data.data, columns)
      }
      for (const item of data.data) {
        item.games.forEach((game, index) => { game.rank = index + 1 })
        item.rows = gridRows(item.games, columns)
      }
      const len = columns === 1 ? 1.4 : columns
      data.style = `<style>\n#container,.games{\nwidth: ${len * 370}px;\n}\n</style>`
      fallbackCanvas = () => canvas.inventory.render(data.data, columns)
    }
    let img
    try {
      img = await puppeteer.screenshot(`${Version.pluginName}/${path}`, data)
    } catch (error) {
      logger.warn(`[图片生成][puppeteer] ${path} 渲染异常`, error.message)
    }
    if (!img && fallbackCanvas && canvas.hasCanvas) {
      try {
        logger.warn(`[图片生成][puppeteer] ${path} 渲染失败，自动回退至 Canvas`)
        img = await fallbackCanvas()
      } catch (error) {
        logger.error(`[图片生成][canvas] ${path} 回退渲染失败`, error.message)
      }
    }
    return img || Config.tips.makeImageFailedTips
  }
}

export default Render
