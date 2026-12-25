import { utils, db, bind } from '#models'
import { App, Config } from '#components'
import { logger } from '#lib'

const appInfo = {
  id: 'bind',
  name: '绑定Steam'
}

const bindGuideNodes = [
  [
    '【Steam 账号绑定教程】支持以下 3 种方式，任选其一即可：',
    '1. 好友码：#steam绑定 你的好友码',
    '2. 个人主页链接：#steam绑定 https://steamcommunity.com/id/xxx 或 /profiles/xxx',
    '3. 17 位 SteamID：#steam绑定 76561198xxxxxxxxx'
  ].join('\n'),
  [
    '【怎么找到好友码或主页链接？】',
    '• 电脑客户端 / 手机 Steam App → 好友 → 添加好友 → 复制「你的好友代码」',
    '• 打开 Steam 个人资料页 → 复制页面链接（不管是 /id/自定义名 还是 /profiles/数字 都能自动识别）',
    '• 支持绑定多个账号：发送 #steam 查看序号，#steam更换绑定 序号 切换，#steam解除绑定 序号 解绑'
  ].join('\n'),
  [
    '【查不到库存 / 成就 / 游玩状态？检查隐私设置】',
    '1. 打开 Steam 个人资料 → 编辑个人资料 → 隐私设置',
    '2. 将「我的个人资料」和「游戏详情」设为「公开」',
    '3. 如需统计时长，请取消勾选「始终对其他用户隐藏我的总游戏时间」'
  ].join('\n'),
  [
    '【绑定完成后试试这些指令】',
    '• 个人查询：#steam状态、#steam库存、#steam游戏库体检、#steam玩什么',
    '• 群友互动：#steam共同游戏、#steam开黑推荐、#steam猜游戏、#steam群周报',
    '• 优惠追踪：#steam喜加一、#steam史低 游戏名、#steam共同愿望单优惠'
  ].join('\n')
]

function formatResolveError (result, action = '绑定') {
  switch (result.reason) {
    case 'vanity_not_found':
      return `没有找到自定义链接「${result.vanity}」对应的 Steam 账号，请检查拼写或改用好友码 / 17 位 SteamID ${action}~\n发送 #steam绑定帮助 查看详细教程`
    case 'vanity_error':
      return `解析自定义链接「${result.vanity}」失败（Steam 接口暂时不可用），请稍后重试或直接用好友码 / 17 位 SteamID ${action}~`
    case 'invalid_id':
      return `输入的 SteamID 或好友码格式无效哦~\n示例：#steam绑定 好友码 或 #steam绑定 个人主页链接（发 #steam绑定帮助 看教程）`
    default:
      return `不支持直接用 Steam 昵称${action}哦（昵称容易重名）~\n请改发好友码、17 位 SteamID 或个人主页链接，发送 #steam绑定帮助 查看教程`
  }
}

const rule = {
  getBindImg: {
    // 这个指令必须# 不然可能会误触发
    reg: /^#steam$/i,
    fnc: async e => await bind.getBindSteamIdsImg(e.self_id, utils.bot.getAtUid(e.at, e.user_id), e.group_id)
  },
  bindHelp: {
    reg: App.getReg('(?:怎么|如何)绑定(?:帮助|教程|引导|指引|指南|说明)?'),
    cfg: {
      apiKey: false
    },
    fnc: async e => utils.bot.replySmart(e, bindGuideNodes, { title: 'Steam 账号绑定与隐私设置教程', forceForward: true })
  },
  bind: {
    reg: App.getReg('(?:[切更]换)?(?:绑定|bind)(?:\\s*(.+))?'),
    fnc: async e => {
      // 如果是主人可以at其他用户进行绑定
      const uid = utils.bot.getAtUid(e.isMaster ? e.at : '', e.user_id)
      const textId = (rule.bind.reg.exec(e.msg)[1] || '').trim()
      const userBindAll = await db.user.getAllByUserId(uid)
      if (!textId) {
        if (!userBindAll.length) {
          return utils.bot.replySmart(e, bindGuideNodes, { title: 'Steam 账号绑定与隐私设置教程', forceForward: true })
        }
        return await bind.getBindSteamIdsImg(e.self_id, uid, e.group_id, userBindAll)
      }
      if (/^(?:帮助|教程|引导|指引|指南|说明|怎么绑)$/i.test(textId)) {
        return utils.bot.replySmart(e, bindGuideNodes, { title: 'Steam 账号绑定与隐私设置教程', forceForward: true })
      }
      const isDigits = /^\d+$/.test(textId)
      const num = isDigits ? Number(textId) : -1
      const index = num >= 1 && num <= userBindAll.length ? num - 1 : -1
      let steamId = index >= 0 ? userBindAll[index].steamId : false
      if (!steamId) {
        const resolved = await utils.steam.resolveSteamIdDetail(textId)
        if (!resolved.steamId) {
          return formatResolveError(resolved, '绑定')
        }
        steamId = resolved.steamId
      }
      // 检查steamId是否被绑定
      const bindInfo = await db.user.getBySteamId(steamId)
      if (bindInfo) {
        if (bindInfo.userId == uid) {
          await db.user.set(uid, steamId)
        } else {
          return Config.tips.repeatBindTips
        }
      } else {
        await db.user.add(uid, steamId)
        // 群聊绑定才添加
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
      return await bind.getBindSteamIdsImg(e.self_id, uid, e.group_id)
    }
  },
  unbind: {
    reg: App.getReg('(?:强制)?(?:解除?绑定?|unbind|取消绑定)(?:\\s*(.+))?'),
    fnc: async e => {
      const textId = (rule.unbind.reg.exec(e.msg)[1] || '').trim()
      if (!textId) {
        return '请带上序号、SteamID、好友码或个人主页链接哦~（发 #steam 可查看已绑定的序号）'
      }
      const isForce = e.msg.includes('强制') && e.isMaster
      // 如果是主人可以at其他用户进行绑定
      const uid = utils.bot.getAtUid(e.isMaster ? e.at : '', e.user_id)
      const userBindAll = await db.user.getAllByUserId(uid)
      const isDigits = /^\d+$/.test(textId)
      const num = isDigits ? Number(textId) : -1
      const index = num >= 1 && num <= userBindAll.length ? num - 1 : -1
      let steamId = index >= 0 ? userBindAll[index].steamId : false
      if (!steamId) {
        const resolved = await utils.steam.resolveSteamIdDetail(textId)
        if (!resolved.steamId) {
          return formatResolveError(resolved, '解绑')
        }
        steamId = resolved.steamId
      }
      // 检查steamId是否被绑定
      const bindInfo = await db.user.getBySteamId(steamId)
      if (bindInfo) {
        if (bindInfo.userId == uid || isForce) {
          const id = isForce ? bindInfo.userId : uid
          try {
            await db.user.del(id, steamId)
            return `已解除绑定${steamId}`
          } catch (error) {
            logger.error(error)
            return `解绑失败了, 请稍后再试\n${error.message}`
          }
        } else {
          return '只能解绑自己绑定的steamId哦'
        }
      }
      return '还没有人绑定这个steamId呢'
    }
  }
}

export const app = new App(appInfo, rule).create()
