import { App, Config, Render } from '#components'
import { onlineSheet } from '../models/pictures/online.js'
import { api, utils } from '#models'

const appInfo = {
  id: 'online',
  name: 'Online'
}

const rule = {
  online: {
    reg: App.getReg('在线(?:统计|数据|人数)?\\s*(\\d*)'),
    cfg: {
      appid: true
    },
    fnc: async (e, { appid }) => {
      const [players, games] = await Promise.all([
        api.ISteamUserStats.GetNumberOfCurrentPlayers(appid),
        utils.steam.getGameSchineseInfo([appid]).catch(() => ({}))
      ])
      if (players === false) {
        return '查询失败，可能没有这个游戏?'
      }
      const game = games[appid]
      const sheet = onlineSheet({
        name: game?.name, appid, players,
        image: utils.steam.getHeaderImgUrlByAppid(appid, 'apps', game?.header),
        fallback: utils.steam.getHeaderImgUrlByAppid(appid)
      })
      const image = await Render.render('common/sheet', { sheet })
      if (image && image !== Config.tips.makeImageFailedTips) return image
      return `当前在线人数: ${players}`
    }
  }
}

export const app = new App(appInfo, rule).create()
