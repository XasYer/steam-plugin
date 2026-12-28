import { Config } from '#components'
import { redis } from '#lib'
import { readMany } from '../task/cache.js'
import { singleFlight } from './pool.js'

const usage = new Map()
const active = new Map()
const cooldown = new Map()
let lastSync = 0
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

export async function countRequest (name, days = 3) {
  try {
    if (await redis.incr(name) === 1) await redis.expire(name, days * 86400)
  } catch { /* 统计不可用时不阻塞请求 */ }
}

const usageKey = (day, key) => `steam-plugin:useKey:${day}:${key}`
const limitKey = key => 'steam-plugin:429key:' + key

// 首次请求、跨天或配置变化时共享同一次批量读取。旧版 429 记录的值为 1。
async function sync (keys, day) {
  const now = Date.now()
  if (usageDay === day && now - lastSync < 30000 && keys.every(key => usage.has(key))) return
  await singleFlight(JSON.stringify(['keys', day, keys]), async () => {
    if (usageDay !== day) {
      usage.clear()
      usageDay = day
    }
    let timer
    try {
      const [counts, limits] = await Promise.race([
        Promise.all([readMany(keys.map(key => usageKey(day, key))), readMany(keys.map(limitKey))]),
        new Promise((resolve, reject) => {
          timer = setTimeout(() => reject(new Error('Redis 读取超时')), 1000)
        })
      ])
      if (usageDay !== day) return
      keys.forEach((key, i) => {
        usage.set(key, Math.max(usage.get(key) || 0, Number(counts[i]) || 0))
        const until = Number(limits[i]) === 1 ? now + 60000 : Number(limits[i])
        if (until > now) cooldown.set(key, Math.max(cooldown.get(key) || 0, until))
      })
    } catch {
      // Redis 不可用时继续按本进程的在途数和用量分配。
      for (const key of keys) if (!usage.has(key)) usage.set(key, 0)
    } finally {
      clearTimeout(timer)
    }
    lastSync = now
  })
}

export async function reserveKey (keys, day) {
  if (!keys.length) return
  await sync(keys, day)
  const now = Date.now()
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
    if (diff < 0 || (diff === 0 && usage.get(other) < usage.get(key))) key = other
  }
  active.set(key, (active.get(key) || 0) + 1)
  usage.set(key, (usage.get(key) || 0) + 1)
  return key
}

export function releaseKey (key, day, success) {
  if (!key) return
  if (active.get(key) > 1) active.set(key, active.get(key) - 1)
  else active.delete(key)
  if (success) countRequest(usageKey(day, key), 7)
}

export function coolKey (key) {
  const until = Date.now() + 600000
  cooldown.set(key, until)
  Promise.resolve().then(() => redis.set(limitKey(key), String(until), { EX: 600 })).catch(() => {})
}
