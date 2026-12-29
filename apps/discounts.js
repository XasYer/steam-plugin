import { App, Config, Render } from '#components'
import { api, utils } from '#models'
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
      const { appids, skipped } = await api.IStoreService.GetDiscoveryQueue(accessToken, country)
      const infoList = await api.IStoreBrowseService.GetItems(appids, { include_assets: true })
      const games = appids.map(appid => {
        const info = infoList[appid]
        if (!info) {
          return {
            appid
          }
        }
        return {
          appid,
          name: info.name,
          image: utils.steam.getHeaderImgUrlByAppid(appid, 'apps', info.assets?.header),
          price: utils.steam.generatePrice(info.best_purchase_option, info.is_free)
        }
      })
      const data = [{
        title: `${await utils.bot.getUserName(e.self_id, e.user_id, e.group_id) || e.user_id}的探索队列`,
        desc: [`已跳过${skipped}个游戏`, '#steam探索队列跳过+appid', '#steam探索队列全部跳过'],
        games
      }]
      return await Render.render('inventory/index', {
        data,
        schinese: true
      })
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
