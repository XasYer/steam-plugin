import { db, utils, api } from '#models'
import { Config, Render } from '#components'
import { mergeSubscriptions, types } from '../subscriptions.js'
import { bindingsSheet } from '../pictures/accounts.js'
import { hook } from '../../components/services/registry.js'

function visibleTypes (bid, gid) {
  const { enable, whiteBotList, blackBotList, stateChange, userInventoryChange, userWishlistChange } = Config.push
  if (!gid || !enable || !utils.bot.checkGroup(gid).success) return []
  if (whiteBotList.length && !whiteBotList.some(i => i == bid)) return []
  if (blackBotList.some(i => i == bid)) return []
  const enabled = { play: enable, state: stateChange, inventory: userInventoryChange, wishlist: userWishlistChange }
  return types.filter(({ key }) => enabled[key])
}

// 仅提取绑定方式，令牌和数据库记录不传入图片模板。
export async function getBindSteamIdsImg (bid, uid, gid, list, group = '本群') {
  if (!list) list = await db.user.getAllByUserId(uid)
  if (!list.length) return Config.tips.noSteamIdTips
  const keys = visibleTypes(bid, gid)
  const [badges, pushes, accounts, name, avatar] = await Promise.all([
    hook('binding.badges', { userId: uid, steamIds: Object.freeze(list.map(row => row.steamId)) }),
    keys.length ? db.push.getAllByUserIdAndGroupId(uid, gid) : [],
    Config.steam.apiKey.length ? api.IPlayerService.GetPlayerLinkDetails(list.map(row => row.steamId)).catch(() => []) : [],
    utils.bot.getUserName(bid, uid, gid),
    utils.bot.getUserAvatar(bid, uid, gid)
  ])
  const marks = new Map()
  for (const { steamIds, label, icon } of badges) {
    if (!Array.isArray(steamIds) || typeof label !== 'string' || !label) continue
    for (const id of steamIds) {
      if (!marks.has(String(id))) marks.set(String(id), { label, icon })
    }
  }
  const subs = mergeSubscriptions(pushes)
  const profiles = new Map(accounts.map(row => [String(row?.public_data?.steamid), row?.public_data]))
  const rows = list.map(({ steamId, isBind }, index) => {
    const profile = profiles.get(String(steamId))
    const digest = Config.other.steamAvatar && profile?.sha_digest_avatar
    const hash = digest && Buffer.from(digest, 'base64').toString('hex')
    return {
      ...subs.get(String(steamId)), steamId, isBind, index: index + 1,
      code: /^\d{17}$/.test(steamId) ? utils.steam.getFriendCode(steamId) : '—',
      name: profile?.persona_name?.trim() || name || String(uid),
      badge: marks.get(String(steamId)),
      avatar: hash ? `https://avatars.steamstatic.com/${hash}_full.jpg` : avatar
    }
  })
  const sheet = bindingsSheet({ owner: String(name || uid), group, rows, keys })
  return Render.render('common/sheet', { sheet })
}
