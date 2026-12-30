import { utils, db, bind } from '#models'
import { App, Config } from '#components'
import { logger } from '#lib'
import { hook } from '../components/services/registry.js'
import { groupName } from '../models/groupMembers.js'

const appInfo = {
  id: 'bind',
  name: '绑定Steam'
}

function bindingImage (e, uid, accounts) {
  return bind.getBindSteamIdsImg(e.self_id, uid, e.group_id, accounts, groupName(e))
}

// 只有主人可以代其他用户操作。序号优先匹配该用户的绑定列表，其余按好友码或 SteamID 解析。
async function bindingTarget (e, input) {
  const uid = utils.bot.getAtUid(e.isMaster ? e.at : '', e.user_id)
  const accounts = await db.user.getAllByUserId(uid)
  if (!input) return { uid, accounts }

  const indexed = accounts[Number(input) - 1]
  const steamId = indexed ? indexed.steamId : utils.steam.getSteamId(input)
  const owner = steamId && await db.user.getBySteamId(steamId)
  return { uid, steamId, owner }
}

// 只把已校验的目标传给验证扩展，原始消息和当前登录态不进入绑定事件。
function bindingEvent (e, action, uid, steamId, force = false) {
  return Object.freeze({
    action, uid, steamId, force, userId: e.user_id, botId: e.self_id, groupId: e.group_id
  })
}

async function checkBinding (event, ...steps) {
  for (const step of steps) {
    const result = await hook('binding.' + step, event)
    if (result !== undefined) return typeof result === 'string' && result ? result : '未通过账号验证'
  }
}

async function notifyBinding (event) {
  // 通知失败时写入已经成功，不能提示用户再次执行同一操作。
  try {
    await hook(event.action === 'unbind' ? 'binding.afterUnbind' : 'binding.after', event)
  } catch (error) {
    logger.error('绑定完成通知失败', error)
  }
}

const rule = {
  getBindImg: {
    cfg: { apiKey: false },
    // 这个指令必须# 不然可能会误触发
    reg: /^#steam$/i,
    fnc: e => bindingImage(e, utils.bot.getAtUid(e.at, e.user_id))
  },
  bind: {
    cfg: { apiKey: false },
    reg: App.getReg('(?:[切更]换)?(?:绑定|bind)\\s*(\\d+)?'),
    fnc: async e => {
      const input = rule.bind.reg.exec(e.msg)[1]
      const { uid, accounts, steamId, owner } = await bindingTarget(e, input)
      if (!input) return bindingImage(e, uid, accounts)
      if (!steamId) return '请检查 SteamID 或好友码是否有效'
      if (owner && owner.userId != uid) return Config.tips.repeatBindTips

      const event = bindingEvent(e, owner ? 'switch' : 'bind', uid, steamId)
      const denied = await checkBinding(event, 'before', 'verify')
      if (denied) return denied
      if (owner) {
        await db.user.set(uid, steamId)
      } else {
        await db.user.add(uid, steamId)
        // 只有在群内首次绑定时才创建默认订阅。
        if (e.group_id) {
          await db.push.setNA(uid, steamId)
          await db.push.set(uid, steamId, e.self_id, e.group_id, {
            play: Config.push.defaultPush,
            state: Config.push.defaultPush,
            inventory: false,
            wishlist: false
          })
        }
      }
      await notifyBinding(event)
      return bindingImage(e, uid)
    }
  },
  unbind: {
    cfg: { apiKey: false },
    reg: App.getReg('(?:强制)?(?:解除?绑定?|unbind|取消绑定)\\s*(\\d+)?'),
    fnc: async e => {
      const input = rule.unbind.reg.exec(e.msg)[1]
      if (!input) return '要和SteamID或好友码一起发送哦'
      const { uid, steamId, owner } = await bindingTarget(e, input)
      if (!steamId) return '请检查 SteamID 或好友码是否有效'
      if (!owner) return '还没有人绑定这个steamId呢'
      const force = e.isMaster && e.msg.includes('强制')
      if (!force && owner.userId != uid) return '只能解绑自己绑定的steamId哦'

      const event = bindingEvent(e, 'unbind', force ? owner.userId : uid, steamId, !!force)
      const denied = await checkBinding(event, 'beforeUnbind')
      if (denied) return denied
      try {
        await db.user.del(event.uid, steamId)
        await notifyBinding(event)
        return `已解除绑定${steamId}`
      } catch (error) {
        logger.error(error)
        return '解绑失败了, 请稍后再试'
      }
    }
  }
}

export const app = new App(appInfo, rule).create()
