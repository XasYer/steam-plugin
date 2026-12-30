import { db, utils } from '#models'
import Config from './Config.js'
import { checkPermission } from './services/registry.js'

// 参数中的首个数字可用作 AppID，最后一个剩余数字可用作序号、好友码或 SteamID。
// 保留 nums 原始顺序，年度回顾等指令还要自行解析。
export async function commandOptions (e, cfg) {
  const nums = e.msg.match(/\d+/g) || []
  const options = { uid: e.user_id, nums }
  if (cfg.appid) {
    if (!nums.length) return { message: Config.tips.noAppidTips }
    options.appid = nums[0]
  }
  if (cfg.require) {
    const result = await checkPermission(cfg.require, e.user_id)
    if (!result.allowed) return { message: result.message }
  }
  if (cfg.steamId) {
    const input = nums.length > (cfg.appid ? 1 : 0) ? nums.at(-1) : undefined
    const account = await resolveAccount(e, input)
    if (!account.steamId) return account
    Object.assign(options, account)
  }
  if (cfg.accessToken) {
    // 登录态始终取自发起人，不能通过 @ 其他用户切换凭据。
    const token = await utils.steam.getAccessToken(e.user_id, undefined, cfg.accessToken)
    if (!token.success) return { message: token.message }
    options.accessToken = token.accessToken
    options.cookie = token.cookie
    options.steamId = token.steamId
    if (token.signal) options.authSignal = token.signal
  }
  return { options }
}

async function resolveAccount (e, input) {
  const uid = utils.bot.getAtUid(e.at, e.user_id)
  const accounts = await db.user.getAllByUserId(uid)
  const bindSteamId = accounts.find(item => item.isBind)?.steamId
  if (!input && !bindSteamId) return { message: Config.tips.noSteamIdTips, reply: { at: uid } }

  const indexed = input && accounts[Number(input) - 1]
  const explicit = input && !indexed
  const steamId = utils.steam.getSteamId(indexed ? indexed.steamId : input || bindSteamId)
  if (!steamId) return { message: '请检查 SteamID 或好友码是否有效' }
  return {
    uid: explicit ? e.user_id : uid,
    userSteamIdList: accounts.map(item => item.steamId),
    bindSteamId,
    steamId,
    ...(explicit && { textSteamId: input })
  }
}
