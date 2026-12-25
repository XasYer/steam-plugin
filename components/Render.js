import { pushLayout } from '../models/pushLayout.js'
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

function columnCount (length) {
  return Math.min(length, Math.max(1, Math.trunc(Config.other.itemLength) || 1))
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
    if (path === 'push/index') {
      data.layout = pushLayout(params.card, Config.other.renderScale)
      if (Config.other.renderType == 2) return canvas.push.render(params.card, data.layout)
      fallbackCanvas = () => canvas.push.render(params.card, data.layout)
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
      const columns = maxCards ? Math.min(3, columnCount(maxCards)) : Math.min(3, Math.max(2, Math.trunc(Config.other.itemLength) || 3))
      const reportData = { ...params, sections }
      if (Config.other.renderType == 2) return canvas.report.render(reportData, columns)
      data.sections = sections
      data.columns = columns
      data.width = columns * 260 + 45
      fallbackCanvas = () => canvas.report.render(reportData, columns)
    } else if (path === 'inventory/gallery') {
      const games = await prepareGames(params.games, true)
      const columns = columnCount(games.length)
      if (Config.other.renderType == 2) {
        return canvas.gallery.render({ ...params, games }, columns)
      }
      data.columns = columns
      data.hidden = params.count - games.length
      data.playtimeForever = hours.format(params.playtimeForever / 60)
      data.playtime2weeks = hours.format(params.playtime2weeks / 60)
      data.games = games.map((game, index) => ({
        ...game,
        rank: String(index + 1).padStart(2, '0'),
        hours: hours.format((game.playtime_forever || 0) / 60),
        recent: game.playtime_2weeks ? hours.format(game.playtime_2weeks / 60) : '',
        fallback: utils.steam.getHeaderImgUrlByAppid(game.appid)
      }))
      fallbackCanvas = () => canvas.gallery.render({ ...params, games }, columns)
    } else if (path === 'inventory/index') {
      const hiddenLength = Config.other.hiddenLength
      const minLength = columnCount(Math.max(...params.data.map(i => i.games?.length || 0)))
      params.data = await Promise.all(params.data.map(async i => {
        if (!Array.isArray(i.desc)) i.desc = [i.desc].filter(Boolean)
        if (!i.games) i.games = []
        if (i.games.length > hiddenLength) {
          const length = i.games.length - hiddenLength
          i.desc.push(`太多辣 ! 已隐藏${length}个项目`)
          i.games.length = hiddenLength
        }
        i.games = await prepareGames(i.games, params.schinese)
        return i
      }))
      const len = minLength === 1 ? 1.5 : minLength
      data.totalCount = params.data.reduce((sum, s) => sum + (s.games?.length || 0), 0)
      data.style = `<style>\nbody, #container { width: ${Math.round(len * 380 + 56)}px; }\n.games { --cols: ${minLength}; }\n</style>`
      if (Config.other.renderType == 2) {
        return canvas.inventory.render(params.data, minLength)
      }
      fallbackCanvas = () => canvas.inventory.render(params.data, minLength)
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
