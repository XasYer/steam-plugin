import { db } from '#models'
import { groupMembers, groupName } from './groupMembers.js'
import { displayLimit } from './layout/grid.js'
import { getSteamAuth } from '../components/steamAuth.js'

export const types = [
  { key: 'play', label: '游玩', icon: 'playing' },
  { key: 'state', label: '状态', icon: 'pulse' },
  { key: 'inventory', label: '库存', icon: 'box' },
  { key: 'wishlist', label: '愿望单', icon: 'heart' }
]

// 多机器人可能为同一个账号保存了多条订阅，只合并本群的开启项，不修改数据库。
export function mergeSubscriptions (rows) {
  const result = new Map()
  for (const row of rows) {
    const id = String(row.steamId)
    const item = result.get(id) || { steamId: id, userId: row.userId, botId: row.botId }
    if (item.userId == '0' && row.userId != '0') {
      item.userId = row.userId
      item.botId = row.botId
    }
    for (const { key } of types) if (row[key]) item[key] = true
    result.set(id, item)
  }
  return result
}

export async function subscriptionList (event, hiddenLength) {
  const [rows, families] = await Promise.all([
    db.push.getAllByGroupId(event.group_id, { play: true, state: true, inventory: true, wishlist: true }),
    getSteamAuth()?.family?.list?.(event.group_id) ?? []
  ])
  const personal = [...mergeSubscriptions(rows).values()]
  const family = [...mergeSubscriptions(families).values()]
  if (!personal.length && !family.length) return
  const members = new Set([...personal, ...family].map(i => String(i.userId)).filter(id => id !== '0'))
  const counts = types.map(({ key }) => personal.filter(row => row[key]).length)
  const limit = displayLimit(hiddenLength)
  const shown = personal.slice(0, limit)
  const homes = family.slice(0, limit)
  const lookup = await groupMembers(event, [...shown, ...homes])
  function account (row) {
    const { qq, steam, avatar } = lookup(row)
    const name = row.userId == '0' ? '未绑定' : qq || String(row.userId)
    return { ...row, avatar, qq: name, steam: steam || 'Steam 用户' }
  }
  return {
    group: groupName(event), members: members.size, accounts: new Set([...personal, ...family].map(i => i.steamId)).size,
    counts, total: personal.length, familyTotal: family.length,
    personal: shown.map(account), family: homes.map(account)
  }
}
