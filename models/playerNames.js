import { api, utils } from '#models'

// 手动输入好友码时，uid 可能是查询者。只在绑定列表能确认归属时使用对应的 QQ 资料。
export function boundUserId (e, { uid, steamId, textSteamId, userSteamIdList }) {
  if (!textSteamId) return uid
  if (!userSteamIdList?.some(id => String(id) === steamId)) return
  return e.at ? utils.bot.getAtUid(e.at, e.user_id) : uid
}

export async function qqNickname (e, uid) {
  if (!uid || uid == '0') return ''
  const name = await utils.bot.getUserName(e.self_id, uid, e.group_id)
  if (name && String(name) !== String(uid)) return String(name).trim()
  // 部分适配器在私聊中只能返回用户 ID，消息发送者的昵称仅用于本人查询。
  if (uid == e.user_id) return (e.sender?.card || e.sender?.nickname || '').trim()
  return ''
}

export async function steamProfile (steamId) {
  try {
    const players = await api.ISteamUser.GetPlayerSummaries(steamId)
    return players.find(p => p.steamid === steamId) || {}
  } catch {
    // 昵称查询失败不影响库存查询和新增推送。
    return {}
  }
}

export function playerNames (qqName, steamName, steamId, userId) {
  // 旧订阅没有 QQ 绑定，退群后也可能只拿到用户 ID。
  const name = userId == '0' || qqName == userId ? '' : String(qqName || '').trim()
  const steam = String(steamName || '').trim()
  return { name: name || steam || steamId, steamName: name && name !== steam ? steam : '' }
}

export async function libraryOwner (e, options) {
  const uid = boundUserId(e, options)
  const [qq, profile] = await Promise.all([qqNickname(e, uid), steamProfile(options.steamId)])
  return { ...playerNames(qq, profile.personaname, options.steamId), uid, avatar: profile.avatarfull }
}

// 账号私有页面使用令牌所属用户，复用可见昵称和头像回退规则。
export async function accountOwner (e, steamId, steamAvatar) {
  const [owner, avatar] = await Promise.all([
    libraryOwner(e, { steamId, uid: e.user_id }),
    utils.bot.getUserAvatar(e.self_id, e.user_id, e.group_id)
  ])
  return { ...owner, avatar: avatar || (steamAvatar && owner.avatar) }
}
