import { utils, api, group } from '#models'
import { Render, App, Config } from '#components'
import _ from 'lodash'
import { libraryOwner } from '../models/playerNames.js'
import { displayLimit } from '../models/gridColumns.js'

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

      const items = await api.IStoreBrowseService.GetItems(games.map(i => i.appid), {
        include_assets: true
      })
      const data = games.map(i => {
        const assets = items[i.appid]?.assets
        if (!assets) return false
        const image = assets.asset_url_format.replace('${FILENAME}', assets.library_capsule)
        return {
          image: utils.steam.getStaticUrl(image),
          size: getInventoryImageSize(i.playtime_forever)
        }
      }).filter(Boolean)
      return Render.render('inventory/image', {
        data,
        avatar: uid ? await utils.bot.getUserAvatar(e.self_id, uid, e.group_id) : Config.other.steamAvatar && owner.avatar,
        username,
        steamName,
        count,
        playtimeForever: getTime(playtimeForever),
        playtime2weeks: getTime(playtime2weeks),
        limit
      })
    }
  },
  libraryReport: {
    reg: App.getReg('(?:游戏库体检|游戏库报告|吃灰报告)\\s*(\\d*)'),
    cfg: {
      tips: true,
      steamId: true
    },
    fnc: async (e, { steamId, uid }) => group.buildLibraryReport(e, steamId, uid)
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
  },
  familyInventory: {
    reg: App.getReg('家庭库存'),
    cfg: {
      tips: true,
      accessToken: true
    },
    fnc: async (e, { accessToken, steamId }) => {
      // 先获取家庭共享信息
      const familyInfo = await api.IFamilyGroupsService.GetFamilyGroupForUser(accessToken, steamId)
      if (!familyInfo?.family_groupid) {
        return `${steamId}未加入家庭`
      }
      // 获取家庭库存
      const familyInventory = await api.IFamilyGroupsService.GetSharedLibraryApps(accessToken, familyInfo.family_groupid, steamId)
      if (!familyInventory?.apps?.length) {
        return `${steamId}家庭库存为空`
      }
      // 过滤掉自己库存的游戏
      const shared = familyInventory.apps.filter(game => !game.owner_steamids.includes(steamId))
      if (!shared.length) return '排除自己拥有的游戏后，家庭库存为空'
      const games = _.orderBy(shared, game => game.rt_playtime || 0, 'desc')
        .slice(0, displayLimit(Config.other.hiddenLength))
        .map(game => ({ appid: game.appid, name: game.name, playtime_forever: game.rt_playtime }))
      return Render.render('inventory/gallery', {
        username: familyInfo.family_group?.name || 'Steam 家庭',
        title: '的家庭库存',
        summary: `已排除自己拥有的 ${familyInventory.apps.length - shared.length} 款游戏`,
        count: shared.length, games
      })
    }
  },
  privateInventory: {
    reg: App.getReg('私密(库存|游戏)(列表)?'),
    cfg: {
      tips: true,
      accessToken: true
    },
    fnc: async (e, options) => {
      const appids = await api.IAccountPrivateAppsService.GetPrivateAppList(options.accessToken)
      if (!appids.length) {
        return '没有偷偷藏小黄油呢'
      }
      // 私密列表只有 AppID，沿用接口顺序，封面和名称由库存模板按需获取。
      const { name: username, steamName } = await libraryOwner(e, options)
      const games = appids.slice(0, displayLimit(Config.other.hiddenLength)).map(appid => ({ appid }))
      return Render.render('inventory/gallery', {
        username, steamName, title: '的私密库存', hidePlaytime: true,
        summary: `已显示 ${games.length} 款游戏`, order: '按 Steam 列表顺序排列',
        count: appids.length, games
      })
    }
  },
  togglePrivate: {
    reg: App.getReg('(?:添加|删除)私密(?:库存|游戏)(.*)'),
    cfg: {
      accessToken: true,
      appid: true
    },
    fnc: async (e, { accessToken, appid }) => {
      const flag = e.msg.includes('添加')
      await api.IAccountPrivateAppsService.ToggleAppPrivacy(accessToken, [appid], flag)
      return `${flag ? '添加' : '删除'}私密游戏成功~`
    }
  },
  addInventory: {
    reg: App.getReg('入库(?:游戏)?\\s*(\\d*)'),
    cfg: {
      accessToken: true,
      appid: true
    },
    fnc: async (e, { accessToken, appid }) => {
      const infos = await api.IStoreBrowseService.GetItems([appid])
      const info = infos[appid]
      if (!info) {
        return '没有找到这个游戏哦'
      }
      if (!info.is_free) {
        return [info.name, '不是免费游戏!目前价格: ', info.best_purchase_option.formatted_final_price]
      }
      const res = await api.ICheckoutService.AddFreeLicense(accessToken, appid)
      if (res.appids_added?.some(i => i == appid)) {
        // 再获取一下库存确定一下?
        return '入库成功~'
      } else {
        return '入库失败...'
      }
    }
  }
}

/**
 * 将游戏时长(单位:分)转换小时
 * @param {number} time
 * @returns {string}
*/
function getTime(time) {
  return (time / 60).toFixed(1) + 'h'
}

/**
 * 获取库存的图片大小
 * @param {number} time 游戏时间单位分钟
 * @returns {number}
 */
function getInventoryImageSize(time) {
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
