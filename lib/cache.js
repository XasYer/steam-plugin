import { service } from '../components/services/registry.js'
import { LruCache } from '../models/utils/cache.js'

// 仅用于允许随时淘汰的临时数据。所有方法在同一事件循环内完成读改写，对外仍可 await。
const memory = new LruCache(2048, Infinity, 16 * 1024 * 1024)

function read (key, hash = false) {
  const item = memory.entry(key)
  if (item && (typeof item.value === 'object') !== hash) throw new TypeError('缓存值类型不匹配')
  return item
}

function save (key, value, until = Infinity) {
  const bytes = Buffer.byteLength(key) + Buffer.byteLength(typeof value === 'string' ? value : JSON.stringify(value))
  if (bytes > memory.maxBytes) throw new RangeError('单条缓存超过容量上限')
  memory.set(key, value, bytes, until - Date.now())
}

function set (key, value, options = {}) {
  const ttl = options.PX ?? (options.EX == null ? Infinity : options.EX * 1000)
  if (!(ttl > 0)) throw new RangeError('缓存有效期必须大于零')
  save(key, String(value), Date.now() + Number(ttl))
  return 'OK'
}

function incrBy (key, amount) {
  const item = read(key)
  const value = Number(item?.value ?? 0) + Number(amount)
  if (!Number.isSafeInteger(value)) throw new TypeError('计数值必须为安全整数')
  save(key, String(value), item?.until)
  return value
}

export default service('cache', {
  get: key => read(key)?.value ?? null,
  set,
  setEx: (key, seconds, value) => set(key, value, { EX: seconds }),
  del: key => Number(!!memory.entry(key) && memory.delete(key)),
  exists: key => Number(!!memory.entry(key)),
  expire (key, seconds) {
    if (!Number.isFinite(Number(seconds))) throw new TypeError('缓存有效期必须为有限数字')
    const item = memory.entry(key)
    if (!item) return false
    if (seconds <= 0) memory.delete(key)
    else item.until = Date.now() + seconds * 1000
    return true
  },
  ttl (key) {
    const item = memory.entry(key)
    if (!item) return -2
    return item.until === Infinity ? -1 : Math.ceil((item.until - Date.now()) / 1000)
  },
  incr: key => incrBy(key, 1),
  incrBy,
  decr: key => incrBy(key, -1),
  hGet (key, field) {
    const data = read(key, true)?.value
    return data && Object.hasOwn(data, field) ? data[field] : null
  },
  hGetAll: key => ({ ...read(key, true)?.value }),
  hSet (key, field, value) {
    const item = read(key, true)
    const data = Object.assign(Object.create(null), item?.value)
    const fields = typeof field === 'object' ? Object.entries(field) : [[field, value]]
    let added = 0
    for (const [name, text] of fields) {
      if (!Object.hasOwn(data, name)) added++
      data[name] = String(text)
    }
    save(key, data, item?.until)
    return added
  },
  hDel (key, field) {
    const item = read(key, true)
    if (!item) return 0
    const data = { ...item.value }
    let removed = 0
    for (const name of [].concat(field)) {
      if (Object.hasOwn(data, name) && delete data[name]) removed++
    }
    if (Object.keys(data).length) save(key, data, item.until)
    else memory.delete(key)
    return removed
  }
}, { async: true })
