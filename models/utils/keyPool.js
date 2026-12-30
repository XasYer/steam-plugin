import { Config } from '#components'

const usage = new Map()
const active = new Map()
const cooldown = new Map()
let usageDay
let cursor = 0

export function apiKeys () {
  const { apiKey } = Config.steam
  return [...new Set([].concat(apiKey).map(key => String(key || '').trim()).filter(Boolean))]
}

export function getApiConcurrency ({ min = 4, perKey = 2, max = 16 } = {}) {
  const now = Date.now()
  const healthy = apiKeys().filter(key => !(cooldown.get(key) > now)).length
  return Math.max(min, Math.min(max, healthy * perKey))
}

// 分配和十分钟冷却仅在本进程内维护。API Key 不进入缓存服务或数据库。
export async function reserveKey (keys, day) {
  if (!keys.length) return
  if (usageDay !== day) {
    usage.clear()
    usageDay = day
  }
  const now = Date.now()
  for (const [key, until] of cooldown) {
    if (until <= now) cooldown.delete(key)
  }
  const pool = keys.filter(key => !(cooldown.get(key) > now))
  if (!pool.length) {
    const seconds = Math.max(1, Math.ceil((Math.min(...keys.map(key => cooldown.get(key))) - now) / 1000))
    throw Object.assign(new Error(`Steam API Key 限流中，请在约 ${seconds} 秒后重试`), { status: 429 })
  }

  const start = cursor++ % pool.length
  let key = pool[start]
  for (let i = 1; i < pool.length; i++) {
    const other = pool[(start + i) % pool.length]
    const diff = (active.get(other) || 0) - (active.get(key) || 0)
    if (diff < 0 || (diff === 0 && (usage.get(other) || 0) < (usage.get(key) || 0))) key = other
  }
  active.set(key, (active.get(key) || 0) + 1)
  return key
}

export function releaseKey (key, day, success) {
  if (!key) return
  const remaining = active.get(key) - 1
  if (remaining > 0) active.set(key, remaining)
  else active.delete(key)
  if (success && day === usageDay) usage.set(key, (usage.get(key) || 0) + 1)
}

export function coolKey (key) {
  cooldown.set(key, Date.now() + 600000)
}
