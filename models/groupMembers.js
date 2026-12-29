import { Config } from '#components'
import { api, utils } from '#models'
import { mapConcurrent } from './utils/pool.js'

export function groupName (event) {
  const group = event.group_name || event.group?.name || event.group?.group_name || event.group?.info?.group_name || event.contact?.name
  return String(group || '本群')
}

// 只在本次群查询中复用资料。统计和订阅查询均不触发退群清理。
export async function groupMembers (event, users) {
  const steamIds = new Set()
  const members = new Map()
  for (const user of users) {
    if (user.steamId && user.steamId != '0') steamIds.add(String(user.steamId))
    if (user.userId && user.userId != '0') members.set(String(user.userId), user.botId || event.self_id)
  }
  const [players] = await Promise.all([
    steamIds.size ? api.ISteamUser.GetPlayerSummaries([...steamIds]).catch(() => []) : [],
    mapConcurrent([...members], 8, async ([uid, botId]) => {
      const args = [botId, uid, event.group_id]
      const [name, avatar] = await Promise.all([utils.bot.getUserName(...args), utils.bot.getUserAvatar(...args)])
      members.set(uid, { name, avatar })
    })
  ])
  const profiles = new Map(players.map(p => [String(p.steamid), p]))
  return ({ userId, steamId }) => {
    const member = members.get(String(userId))
    const steam = profiles.get(String(steamId))
    const avatar = member?.avatar || (Config.other.steamAvatar && (steam?.avatarfull || steam?.avatarmedium)) || ''
    return { qq: member?.name, steam: steam?.personaname?.trim() || '', avatar }
  }
}
