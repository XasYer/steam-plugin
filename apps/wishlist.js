import moment from 'moment'
import { utils, api } from '#models'
import { App, Config, Render } from '#components'
import { libraryOwner } from '../models/playerNames.js'
import { displayLimit } from '../models/layout/grid.js'

const appInfo = {
  id: 'wishlist',
  name: '愿望单'
}

const rule = {
  list: {
    reg: App.getReg('愿望单\\s*(\\d*)'),
    cfg: {
      tips: true,
      steamId: true
    },
    fnc: async (e, options) => {
      const [owner, wishlist] = await Promise.all([
        libraryOwner(e, options), api.IWishlistService.GetWishlist(options.steamId)
      ])
      if (!wishlist.length) {
        return Config.tips.wishListEmptyTips
      }
      const limit = displayLimit(Config.other.hiddenLength)
      const visible = [...wishlist].sort((a, b) => b.date_added - a.date_added).slice(0, limit)
      const [items, avatar] = await Promise.all([
        api.IStoreBrowseService.GetItems(visible.map(game => game.appid), { include_assets: true }),
        owner.uid && utils.bot.getUserAvatar(e.self_id, owner.uid, e.group_id)
      ])
      const games = visible.map(({ appid, date_added: added }) => {
        const item = items[appid]
        return {
          appid,
          name: item?.name || '未知游戏',
          image: utils.steam.getHeaderImgUrlByAppid(appid, 'apps', item?.assets?.header),
          date: added ? moment.unix(added).format('YYYY.MM.DD') + ' 加入' : '',
          free: item?.is_free,
          upcoming: item?.is_coming_soon,
          option: item?.best_purchase_option
        }
      })
      return Render.render('inventory/wishlist', {
        username: owner.name,
        steamName: owner.steamName,
        avatar: avatar || (Config.other.steamAvatar && owner.avatar),
        country: Config.other.countryCode,
        time: moment().format('YYYY-MM-DD HH:mm'),
        count: wishlist.length,
        games
      })
    }
  },
  add: {
    reg: App.getReg('[添增]加愿望单\\s*(\\d*)'),
    cfg: {
      accessToken: true,
      appid: true
    },
    fnc: async (e, { appid, accessToken }) => {
      await api.IWishlistService.AddToWishlist(accessToken, appid)
      return '已添加愿望单~'
    }
  },
  remove: {
    reg: App.getReg('[删移][除出]愿望单\\s*(\\d*)'),
    cfg: {
      accessToken: true,
      appid: true
    },
    fnc: async (e, { appid, accessToken }) => {
      await api.IWishlistService.RemoveFromWishlist(accessToken, appid)
      return '已移出愿望单~'
    }
  }
}

export const app = new App(appInfo, rule).create()
