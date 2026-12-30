import moment from 'moment'
import { db } from '#models'

// 聚合带好友码、AppID 的动态地址，不展示账号、域名凭据或查询参数。
function endpoint (path) {
  return path.split(/[?#]/)[0].replace(/^(?:https?:)?\/\/[^/]*/i, '').replace(/^\/+|\/+$/g, '')
    .split('/').map(s => /^\d+$/.test(s) || /^[a-f0-9]{24,}$/i.test(s) ? '{id}' : s).join('/') || '其他'
}

// 先归一化再交给数据库，计数失败不阻塞实际请求。
export async function countRequest (day, url) {
  try {
    await db.apiUsage.record(day, endpoint(url))
  } catch { /* 统计不可用时继续请求 */ }
}

export async function apiStats (limit, now = moment()) {
  const dates = [now.format('YYYY-MM-DD'), now.clone().subtract(1, 'day').format('YYYY-MM-DD')]
  const counts = await db.apiUsage.list(...dates)
  const endpoints = new Map()
  const totals = [0, 0]
  for (const { day, endpoint, count } of counts) {
    const index = dates.indexOf(day)
    if (index < 0 || !Number.isSafeInteger(count) || count <= 0) continue
    if (!endpoints.has(endpoint)) endpoints.set(endpoint, [0, 0])
    endpoints.get(endpoint)[index] += count
    totals[index] += count
  }
  if (!endpoints.size) return
  const rows = Array.from(endpoints, ([name, values]) => ({ name, values }))
    .sort((a, b) => b.values[0] - a.values[0] || b.values[1] - a.values[1] || a.name.localeCompare(b.name))
  // 只限制明细行，截断后两天的总数和占比仍使用全部接口的数据。
  return {
    dates, time: now.format('HH:mm'), totals, count: rows.length,
    max: rows.reduce((n, row) => Math.max(n, ...row.values), 0),
    rows: rows.slice(0, limit)
  }
}
