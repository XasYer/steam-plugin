import { App, Config, Render } from '#components'
import { db, utils, task, api } from '#models'
import moment from 'moment'
import { groupName } from '../models/groupMembers.js'
import { displayLimit } from '../models/layout/grid.js'
import { asset } from '../models/store.js'
import { price } from '../models/storePrice.js'
import { groupSnapshot } from '../models/group.js'
import { subscriptionList } from '../models/subscriptions.js'
import { subscriptionsSheet } from '../models/pictures/accounts.js'

// 由内置应用或 DLC 加载器启动，单独导入模块时不运行推送。
export const enable = () => task.startTask()
export const disable = () => task.stopTask()

const appInfo = {
  id: 'push',
  name: '推送'
}

const rule = {
  push: {
    reg: App.getReg('(?:开启|关闭)(游玩|库存|愿望单|状态)?推送\\s*(\\d*)'),
    cfg: {
      group: true,
      steamId: true
    },
    fnc: async (e, { steamId, uid, userSteamIdList }) => {
      const g = utils.bot.checkGroup(e.group_id)
      if (!g.success) {
        return g.message
      }
      const regRet = rule.push.reg.exec(e.msg)
      const type = regRet[1] || '游玩'
      if ((uid != e.user_id && !e.isMaster) || !userSteamIdList.find(i => i == steamId)) {
        return Config.tips.pushPermissionTips.replace('{{type}}', type)
      }
      const key = {
        游玩: 'play',
        库存: 'inventory',
        愿望单: 'wishlist',
        状态: 'state'
      }[type]
      // 判断是否开启对应推送
      if (
        (key === 'inventory' && !Config.push.userInventoryChange) ||
        (key === 'wishlist' && !Config.push.userWishlistChange) ||
        (key === 'state' && !Config.push.stateChange) ||
        (key === 'play' && !Config.push.enable)
      ) {
        return Config.tips.pushDisableTips.replace('{{type}}', type)
      } else if (
        (key === 'inventory' && Config.push.userInventoryChange == 1) ||
        (key === 'wishlist' && Config.push.userWishlistChange == 1)
      ) {
        const token = await utils.steam.getAccessToken(uid, steamId)
        if (!token.success) {
          return `需要#steam扫码登录 后才可以开启${type}推送~`
        }
      }
      const open = e.msg.includes('开启')
      await db.push.set(uid, steamId, e.self_id, e.group_id, { [key]: open })
      return Config.tips.pushChangeTips
        .replace('{{type}}', type)
        .replace('{{target}}', open ? '开启' : '关闭')
        .replace('{{groupId}}', e.group_id)
        .replace('{{userId}}', uid)
        .replace('{{steamId}}', steamId)
    }
  },
  familyInventory: {
    reg: App.getReg('(?:开启|关闭)家庭库存推送'),
    cfg: {
      accessToken: true,
      group: true
    },
    fnc: async (e, { steamId }) => {
      if (!Config.push.familyInventotyAdd) {
        return Config.tips.familyInventoryDisabledTips
      }
      const g = utils.bot.checkGroup(e.group_id)
      if (!g.success) {
        return g.message
      }
      const isOpen = e.msg.includes('开启')
      if (isOpen) {
        await db.familyInventoryPush.add(e.user_id, steamId, e.self_id, e.group_id)
      } else {
        await db.familyInventoryPush.del(e.user_id, steamId, e.self_id, e.group_id)
      }
      return `已${isOpen ? '开启' : '关闭'}家庭库存推送到${e.group_id}~`
    }
  },
  priceChange: {
    reg: App.getReg('(?:开启|关闭|添加|删除)降价推送\\s*(\\d*)'),
    cfg: {
      group: true,
      appid: true
    },
    fnc: async (e, { appid }) => {
      if (!Config.push.priceChange) {
        return Config.tips.pushDisableTips.replace('{{type}}', '降价')
      }
      const g = utils.bot.checkGroup(e.group_id)
      if (!g.success) {
        return g.message
      }
      if (Config.push.priceChange == 1) {
        const token = await utils.steam.getAccessToken(e.user_id)
        if (!token.success) {
          return '需要#steam扫码登录 后才可以开启降价推送~'
        }
      }
      // 看看是不是免费游戏以及未发行的游戏
      const info = (await api.IStoreBrowseService.GetItems(appid))[appid]
      if (!info) {
        return `没有找到appid为${appid}的游戏~`
      }
      if (info.is_coming_soon) {
        return `${info.name}暂未发售~`
      }
      if (info.is_free) {
        return `${info.name}是免费游戏,直接添加入库吧~`
      }
      const isOpen = e.msg.includes('开启') || e.msg.includes('添加')
      if (isOpen) {
        await db.priceChangePush.add(appid, e.self_id, e.group_id)
      } else {
        await db.priceChangePush.del(appid, e.self_id, e.group_id)
      }
      return `已${isOpen ? '开启' : '关闭'}${info.name}的降价推送到${e.group_id}~`
    }
  },
  priceChangeList: {
    reg: App.getReg('(本群)?降价推送列表'),
    cfg: { group: true },
    fnc: async e => {
      const g = utils.bot.checkGroup(e.group_id)
      if (!g.success) {
        return g.message
      }
      const list = await db.priceChangePush.getOneGroup(e.group_id)
      if (!list.length) {
        return '本群还没有开启降价推送的游戏哦'
      }
      // 跨机器人去重，先限制展示数量，避免为隐藏的订阅请求商店信息。
      const ids = [...new Set(list.map(i => String(i.appid)))]
      const visible = ids.slice(0, displayLimit(Config.other.hiddenLength))
      const info = await api.IStoreBrowseService.GetItems(visible, { include_assets: true, include_release: true })
      const games = visible.map(appid => {
        const item = info[appid] || {}
        const option = item.best_purchase_option
        const end = option?.active_discounts?.find(d => d.discount_end_date)?.discount_end_date
        const game = {
          appid, name: item.name || '未知游戏',
          image: asset(item, 'header') || utils.steam.getHeaderImgUrlByAppid(appid),
          free: item.is_free, upcoming: item.is_coming_soon || item.release?.is_coming_soon, option
        }
        const { discount } = price(game)
        const date = discount && end ? moment.unix(end).format('MM.DD HH:mm') + ' 结束' : '已订阅'
        return { ...game, date, discount: discount || 0 }
      })
      return Render.render('inventory/wishlist', {
        watch: true, username: groupName(e), country: Config.other.countryCode,
        time: moment().format('YYYY-MM-DD HH:mm'), count: ids.length,
        games: games.sort((a, b) => b.discount - a.discount)
      })
    }
  },
  clearLeftUsers: {
    reg: App.getReg('(?:清除|删除)退群(?:用户)?数据'),
    cfg: {
      group: true,
      apiKey: false
    },
    fnc: async e => {
      if (!e.isMaster) {
        return '只有主人才能操作哦~'
      }
      const memberIds = await utils.bot.getGroupMemberList(e.self_id, e.group_id, true)
      if (!memberIds.length) {
        return '获取群成员列表失败，未清理任何数据，请稍后再试~'
      }
      const count = await db.push.clearLeftUsers(e.group_id, memberIds)
      return count ? `已清理本群退群用户的 ${count} 条推送记录~` : '本群没有需要清理的退群用户推送记录~'
    }
  },
  list: {
    reg: App.getReg('(本群)?推送列表'),
    cfg: { group: true },
    fnc: async e => {
      const g = utils.bot.checkGroup(e.group_id)
      if (!g.success) return g.message
      const data = await subscriptionList(e, Config.other.hiddenLength)
      if (!data) return '本群还没有推送用户哦'
      return Render.render('common/sheet', { sheet: subscriptionsSheet(data) })
    }
  },
  now: {
    reg: App.getReg('(全部)?群友(在玩什么呢?|状态)[?？]?'),
    cfg: {
      tips: true
    },
    fnc: async e => {
      const isAll = e.msg.includes('全部')
      const playing = e.msg.includes('在玩什么')
      const key = JSON.stringify(['group', e.self_id, e.group_id, playing, isAll])
      return utils.request.singleFlight(key, async () => {
        let list = []
        if (isAll) {
          list = await db.push.getAll({}, false)
          if (!list.length) {
            return Config.tips.noSteamIdTips
          }
        } else if (!e.group_id) {
          return '请在群内使用'
        } else {
          const memberList = await utils.bot.getGroupMemberList(e.self_id, e.group_id)
          list = memberList.length
            ? await db.push.getAllByUserIds(memberList, {})
            : await db.push.getAllByGroupId(e.group_id, {})
          if (!list.length) {
            return '本群还没有推送用户哦'
          }
        }
        const page = await groupSnapshot(e, list, playing, isAll)
        if (!page) return '获取玩家状态失败, 再试一次叭'
        return await Render.render('group/index', { page }) || Config.tips.makeImageFailedTips
      })
    }
  },
  run: {
    reg: App.getReg('主动推送'),
    fnc: async e => {
      if (!e.isMaster) {
        return '只有主人才能操作哦~'
      }
      return task.runNow()
    }
  }
}

export const app = new App(appInfo, rule).create()
