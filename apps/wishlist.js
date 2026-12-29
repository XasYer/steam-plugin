import moment from 'moment'
import { utils } from '#models'
import { App, Config, Render } from '#components'
import { libraryOwner } from '../models/playerNames.js'
import { wishlistPage } from '../models/wishlist.js'

const appInfo = {
  id: 'wishlist',
  name: '愿望单'
}

const rule = {
  list: {
    reg: App.getReg('愿望单\\s*(\\d*)'),
    cfg: {
      tips: true,
      apiKey: false,
      steamId: true
    },
    fnc: async (e, options) => {
      const [owner, { count, games }] = await Promise.all([
        libraryOwner(e, options), wishlistPage(options.steamId, Config.other)
      ])
      if (!count) return Config.tips.wishListEmptyTips
      const avatar = owner.uid && await utils.bot.getUserAvatar(e.self_id, owner.uid, e.group_id)
      return Render.render('inventory/wishlist', {
        username: owner.name,
        steamName: owner.steamName,
        avatar: avatar || (Config.other.steamAvatar && owner.avatar),
        country: Config.other.countryCode,
        time: moment().format('YYYY-MM-DD HH:mm'),
        count,
        games
      })
    }
  }
}

export const app = new App(appInfo, rule).create()
