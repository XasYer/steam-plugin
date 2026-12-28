import { App, Config, Render } from '#components'
import { db, utils, task, api } from '#models'
import _ from 'lodash'
import { groupSnapshot } from '../models/group.js'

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
      const infoList = await api.IStoreBrowseService.GetItems(_.uniq(list.map(i => i.appid)), {
        include_assets: true
      })
      const games = []
      for (const appid in infoList) {
        const info = infoList[appid]
        if (!info) {
          continue
        }
        games.push(utils.steam.getPriceItem(appid, info))
      }
      return await Render.render('inventory/index', {
        data: [
          {
            title: '降价推送列表',
            games
          }
        ]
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
    fnc: async e => {
      const g = utils.bot.checkGroup(e.group_id)
      if (!g.success) {
        return g.message
      }
      const list = await db.push.getAllByGroupId(e.group_id, {
        play: true,
        state: true,
        inventory: true,
        wishlist: true
      })
      if (!list.length) {
        return '本群还没有推送用户哦'
      }
      const play = []
      const state = []
      const inventory = []
      const wishlist = []
      for (const i of list) {
        const name = i.userId == '0' ? 'N/A' : await utils.bot.getUserName(i.botId, i.userId, i.groupId) || i.userId
        const info = {
          name,
          desc: i.steamId,
          image: await utils.bot.getUserAvatar(i.botId, i.userId == '0' ? i.botId : i.userId, i.groupId),
          isAvatar: true
        }
        if (i.play) {
          play.push(info)
        }
        if (i.state) {
          state.push(info)
        }
        if (i.inventory) {
          inventory.push(info)
        }
        if (i.wishlist) {
          wishlist.push(info)
        }
      }
      const data = []
      if (play.length) {
        data.push({
          title: '开启游玩推送的用户',
          games: play
        })
      }
      if (state.length) {
        data.push({
          title: '开启状态推送的用户',
          games: state
        })
      }
      if (inventory.length) {
        data.push({
          title: '开启库存推送的用户',
          games: inventory
        })
      }
      if (wishlist.length) {
        data.push({
          title: '开启愿望单推送的用户',
          games: wishlist
        })
      }
      return await Render.render('inventory/index', { data })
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
