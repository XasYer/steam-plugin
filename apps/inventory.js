import { utils, api } from '#models'
import { Render, App, Config } from '#components'
import _ from 'lodash'
import { libraryOwner } from '../models/playerNames.js'
import { asset } from '../models/store.js'
import { displayLimit } from '../models/layout/grid.js'

const appInfo = {
  id: 'inventory',
  name: '库存'
}

const rule = {
  inventory: {
    reg: App.getReg('(?:库存|游戏列表)(?:图片)?\\s*(\\d*)'),
    cfg: {
      tips: true,
      steamId: true
    },
    fnc: async (e, options) => {
      const [owner, ownedGames] = await Promise.all([
        libraryOwner(e, options), api.IPlayerService.GetOwnedGames(options.steamId)
      ])
      const { name: username, steamName, uid } = owner
      if (!ownedGames.length) {
        return Config.tips.inventoryEmptyTips
      }
      // 汇总整个库存，只为实际展示的游戏查询中文名和封面。
      const count = ownedGames.length
      const playtimeForever = _.sumBy(ownedGames, 'playtime_forever') || 0
      const playtime2weeks = _.sumBy(ownedGames, 'playtime_2weeks') || 0
      const limit = displayLimit(Config.other.hiddenLength)
      const games = _.orderBy(ownedGames, 'playtime_forever', 'desc').slice(0, limit)
      if (Config.other.inventoryMode == 1 && !e.msg.includes('图片')) {
        return Render.render('inventory/gallery', {
          username, steamName, count, playtimeForever, playtime2weeks, games
        })
      }

      const [items, avatar] = await Promise.all([
        api.IStoreBrowseService.GetItems(games.map(i => i.appid), { include_assets: true }).catch(() => ({})),
        uid && utils.bot.getUserAvatar(e.self_id, uid, e.group_id)
      ])
      const data = games.map(game => {
        const item = items[game.appid] || { id: game.appid }
        const header = asset(item, 'header') || utils.steam.getHeaderImgUrlByAppid(game.appid)
        return {
          appid: game.appid, title: item.name || game.name || 'AppID ' + game.appid,
          image: asset(item, 'library_capsule') || header, fallback: header,
          size: getInventoryImageSize(game.playtime_forever || 0)
        }
      })
      return Render.render('inventory/image', {
        data,
        avatar: avatar || (Config.other.steamAvatar && owner.avatar),
        username,
        steamName,
        count,
        playtimeForever, playtime2weeks,
        limit
      })
    }
  },
  recently: {
    reg: App.getReg('(?:(?:最近|近期)(?:游?玩|运行|启动))\\s*(\\d*)'),
    cfg: {
      tips: true,
      steamId: true
    },
    fnc: async (e, options) => {
      const [owner, games] = await Promise.all([
        libraryOwner(e, options), api.IPlayerService.GetRecentlyPlayedGames(options.steamId)
      ])
      if (!games.length) {
        return Config.tips.recentPlayEmptyTips
      }
      // 汇总和占比使用完整数据，只为展示的游戏请求封面和中文名。
      const ranked = games.map(game => ({
        ...game, minutes: Math.max(0, Math.trunc(game.playtime_2weeks) || 0)
      })).sort((a, b) => b.minutes - a.minutes)
      const avatar = owner.uid && await utils.bot.getUserAvatar(e.self_id, owner.uid, e.group_id)
      return Render.render('inventory/recent', {
        username: owner.name, steamName: owner.steamName,
        avatar: avatar || (Config.other.steamAvatar && owner.avatar),
        count: games.length, total: _.sumBy(ranked, 'minutes'),
        games: ranked.slice(0, displayLimit(Config.other.hiddenLength))
      })
    }
  }
}

/**
 * 获取库存的图片大小
 * @param {number} time 游戏时间单位分钟
 * @returns {number}
 */
function getInventoryImageSize (time) {
  // 小于1个小时
  if (time < 60) {
    return 1
  }
  // 小于24个小时
  if (time < 1440) {
    return 2
  }
  // 小于72个小时
  if (time < 4320) {
    return 3
  }
  // 小于7天
  if (time < 10080) {
    return 4
  }
  // 小于30天
  if (time < 43200) {
    return 5
  }
  // 大于30天
  return 6
}

export const app = new App(appInfo, rule).create()
