import { utils, api } from '#models'
import { Render, App, Config } from '#components'
import _ from 'lodash'
import { displayLimit } from '../models/layout/grid.js'
import { libraryOwner } from '../models/playerNames.js'
import { rollSheet } from '../models/pictures/games.js'

const appInfo = {
  id: 'rollGame',
  name: 'roll游戏'
}

const rule = {
  rollGame: {
    reg: App.getReg('(玩什么|玩啥|roll)(游戏)?\\s*(\\d*)'),
    cfg: {
      tips: true,
      steamId: true
    },
    fnc: async (e, options) => {
      const [games, owner] = await Promise.all([
        api.IPlayerService.GetOwnedGames(options.steamId), libraryOwner(e, options)
      ])
      if (!games.length) return Config.tips.inventoryEmptyTips
      const limit = displayLimit(Config.other.hiddenLength)
      const count = Math.min(limit, Math.max(1, Math.trunc(Config.other.rollGameCount) || 3))
      const sample = _.sampleSize(games, count)
      const [info, avatar] = await Promise.all([
        utils.steam.getGameSchineseInfo(sample.map(i => i.appid)),
        owner.uid && utils.bot.getUserAvatar(e.self_id, owner.uid, e.group_id)
      ])
      owner.avatar = avatar || (Config.other.steamAvatar && owner.avatar)
      const selected = sample.map(game => {
        const { appid, playtime_forever, playtime_2weeks } = game
        const details = info[appid]
        return {
          appid, playtime_forever, playtime_2weeks, name: details?.name || game.name || '未知游戏',
          image: utils.steam.getHeaderImgUrlByAppid(appid, 'apps', details?.header),
          fallback: utils.steam.getHeaderImgUrlByAppid(appid)
        }
      })
      return Render.render('common/sheet', { sheet: rollSheet({ games: selected, total: games.length, owner }) })
    }
  }
}

export const app = new App(appInfo, rule).create()
