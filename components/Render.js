import _ from 'lodash'
import { join } from 'path'
import { puppeteer } from '#lib'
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
    if (path === 'inventory/gallery') {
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
      const len = minLength === 1 ? 1.4 : minLength
      data.style = `<style>\n#container,.games{\nwidth: ${len * 370}px;\n}\n</style>`
      if (Config.other.renderType == 2) {
        return canvas.inventory.render(params.data, minLength)
      }
    } else if (path === 'game/game') {
      params.data = params.data.map(i => _.sortBy(i.games, 'name')).flat()
      if (Config.other.renderType == 2) {
        return canvas.game.render(params.data)
      } else {
        return this.simpleRender(path, params)
      }
    }
    const img = await puppeteer.screenshot(`${Version.pluginName}/${path}`, data)
    return img || Config.tips.makeImageFailedTips
  },
  async simpleRender (path, params) {
    path = path.replace(/.html$/, '')
    const data = {
      tplFile: `${Version.pluginPath}/resources/${path}.html`,
      pluResPath: `${Version.pluginPath}/resources/`,
      saveId: path.split('/').pop(),
      imgType: 'jpeg',
      pageGotoParams: {
        waitUntil: 'load'
      },
      ...params
    }
    const img = await puppeteer.screenshot(`${Version.pluginName}/${path}`, data)
    return img || Config.tips.makeImageFailedTips
  }
}

export default Render
