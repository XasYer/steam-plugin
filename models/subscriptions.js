import { db } from '#models'
import { groupMembers, groupName } from './groupMembers.js'
import { displayLimit } from './layout/grid.js'
import { hook } from '../components/services/registry.js'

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
  const [rows, sections] = await Promise.all([
    db.push.getAllByGroupId(event.group_id, { play: true, state: true, inventory: true, wishlist: true }),
    hook('push.list', { groupId: event.group_id })
  ])
  const personal = [...mergeSubscriptions(rows).values()]
  const limit = displayLimit(hiddenLength)
  const shown = personal.slice(0, limit)
  const extra = []
  const all = [...personal]
  // 各分区分别去重、截取，再一次性查询可见账号的昵称和头像。
  for (const { title, icon, rows } of sections) {
    if (!Array.isArray(rows) || typeof title !== 'string' || !title) continue
    const current = rows.filter(row => row?.steamId && row.userId != null && String(row.groupId) === String(event.group_id))
    const unique = [...mergeSubscriptions(current).values()]
    if (!unique.length) continue
    for (const row of unique) all.push(row)
    extra.push({ title, icon, total: unique.length, rows: unique.slice(0, limit) })
  }
  if (!all.length) return
  const members = new Set(all.map(i => String(i.userId)).filter(id => id !== '0'))
  const counts = types.map(({ key }) => personal.filter(row => row[key]).length)
  const lookup = await groupMembers(event, shown.concat(extra.flatMap(section => section.rows)))
  function account (row) {
    const { qq, steam, avatar } = lookup(row)
    const name = row.userId == '0' ? '未绑定' : qq || String(row.userId)
    return { ...row, avatar, qq: name, steam: steam || 'Steam 用户' }
  }
  return {
    group: groupName(event), members: members.size, accounts: new Set(all.map(i => i.steamId)).size,
    counts, total: personal.length, personal: shown.map(account),
    extra: extra.map(section => ({ ...section, rows: section.rows.map(account) }))
  }
}
