import { App, Config, Render } from '#components'
import { api } from '#models'
import { accountOwner } from '../models/playerNames.js'
import { displayLimit } from '../models/gridColumns.js'
import { discoveryGames } from '../models/store.js'
import { discoverySheet } from '../models/pictures/games.js'
import { categories, featuredStore } from '../models/discounts.js'

const appInfo = {
  id: 'discounts',
  name: '优惠'
}

const discountsReg = App.getReg(`(特惠|${categories.map(item => item.title).join('|')})`)

const rule = {
  discounts: {
    reg: discountsReg,
    cfg: {
      tips: true
    },
    fnc: async e => {
      const [, command] = discountsReg.exec(e.msg)
      const store = await featuredStore(command, Config.other)
      if (!store) return `暂无${command}数据`
      return Render.render('discounts/index', store)
    }
  },
  queue: {
    reg: App.getReg('探索队列'),
    cfg: {
      tips: true,
      accessToken: true
    },
    fnc: async (e, { accessToken, steamId }) => {
      const country = await api.IUserAccountService.GetUserCountry(accessToken, steamId)
      if (!country) {
        return '获取地区代码失败...'
      }
      const { appids = [], skipped = 0 } = await api.IStoreService.GetDiscoveryQueue(accessToken, country)
      if (!appids.length) return `当前探索队列为空，已跳过 ${skipped} 款游戏`
      const visible = appids.slice(0, displayLimit(Config.other.hiddenLength))
      const [games, owner] = await Promise.all([
        discoveryGames(visible, country),
        accountOwner(e, steamId, Config.other.steamAvatar)
      ])
      const sheet = discoverySheet({ games, total: appids.length, skipped, country, owner })
      return Render.render('common/sheet', { sheet })
    }
  },
  queueSkip: {
    reg: App.getReg('探索队列跳过\\s*(\\d*)'),
    cfg: {
      accessToken: true,
      appid: true
    },
    fnc: async (e, { accessToken, appid }) => {
      await api.IStoreService.SkipDiscoveryQueueItem(accessToken, appid)
      return `已跳过游戏${appid}~`
    }
  },
  queueSkipAll: {
    reg: App.getReg('探索队列全部跳过'),
    cfg: {
      accessToken: true
    },
    fnc: async (e, { accessToken, steamId }) => {
      const country = await api.IUserAccountService.GetUserCountry(accessToken, steamId)
      if (!country) {
        return '获取地区代码失败...'
      }
      const appids = (await api.IStoreService.GetDiscoveryQueue(accessToken, country)).appids
      await Promise.all(appids.map(async appid => await api.IStoreService.SkipDiscoveryQueueItem(accessToken, appid)))
      return '已跳过所有游戏~'
    }
  }
}

export const app = new App(appInfo, rule).create()
