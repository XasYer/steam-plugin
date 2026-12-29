import moment from 'moment'
import { redis } from '#lib'
import { readMany } from './task/cache.js'

// 聚合带好友码、AppID 的动态地址，不展示账号、域名凭据或查询参数。
function endpoint (path) {
  return path.split(/[?#]/)[0].replace(/^https?:\/\/[^/]+\//, '').replace(/^\/+|\/+$/g, '')
    .split('/').map(s => /^\d+$/.test(s) || /^[a-f0-9]{24,}$/i.test(s) ? '{id}' : s).join('/') || '其他'
}

async function dayCounts (date) {
  const prefix = 'steam-plugin:api:' + date + ':'
  const result = new Map()
  const seen = new Set()
  let cursor = 0
  do {
    const res = await redis.scan(cursor, { MATCH: prefix + '*', COUNT: 256 })
    cursor = res.cursor
    const keys = []
    for (const key of res.keys) {
      if (!key.startsWith(prefix) || seen.has(key)) continue
      seen.add(key)
      keys.push(key)
    }
    const counts = await readMany(keys)
    keys.forEach((key, i) => {
      const count = Number(counts[i])
      if (!Number.isSafeInteger(count) || count <= 0) return
      const name = endpoint(key.slice(prefix.length))
      result.set(name, (result.get(name) || 0) + count)
    })
  } while (cursor != 0)
  return result
}

export async function apiStats (limit, now = moment()) {
  const dates = [now.format('YYYY-MM-DD'), now.clone().subtract(1, 'day').format('YYYY-MM-DD')]
  const days = await Promise.all(dates.map(dayCounts))
  const keys = new Set(days.flatMap(day => [...day.keys()]))
  if (!keys.size) return
  const totals = days.map(day => [...day.values()].reduce((sum, n) => sum + n, 0))
  const rows = [...keys].map(name => ({ name, values: days.map(day => day.get(name) || 0) }))
    .sort((a, b) => b.values[0] - a.values[0] || b.values[1] - a.values[1] || a.name.localeCompare(b.name))
  // 只限制明细行，截断后两天的总数和占比仍使用全部接口的数据。
  return {
    dates, time: now.format('HH:mm'), totals, count: rows.length,
    max: rows.reduce((n, row) => Math.max(n, ...row.values), 0),
    rows: rows.slice(0, limit)
  }
}
