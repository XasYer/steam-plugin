import { redis } from '#lib'

/** 兼容只提供 get/set 的适配器。 */
export async function readMany (keys) {
  if (!keys.length) return []
  if (redis.mGet) return redis.mGet(keys)
  return Promise.all(keys.map(key => redis.get(key)))
}

export async function writeMany (entries, ttl) {
  if (!entries.length) return
  const options = ttl ? [{ EX: ttl }] : []
  if (!redis.multi) {
    await Promise.all(entries.map(([key, value]) => redis.set(key, value, ...options)))
    return
  }
  const batch = redis.multi()
  for (const [key, value] of entries) batch.set(key, value, ...options)
  if (batch.execAsPipeline) await batch.execAsPipeline()
  else await batch.exec()
}
