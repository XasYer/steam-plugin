// 按访问顺序淘汰。图片还需要限制总字节数，条目过期后不再复用。
export class LruCache {
  #items = new Map()
  #bytes = 0

  constructor (limit, ttl, maxBytes = Infinity) {
    this.limit = limit
    this.ttl = ttl
    this.maxBytes = maxBytes
  }

  get (key) {
    return this.entry(key)?.value
  }

  entry (key) {
    const entry = this.#items.get(key)
    if (!entry) return
    if (entry.until <= Date.now()) {
      this.delete(key)
      return
    }
    this.#items.delete(key)
    this.#items.set(key, entry)
    return entry
  }

  delete (key) {
    const entry = this.#items.get(key)
    if (!entry) return false
    this.#items.delete(key)
    this.#bytes -= entry.size
    return true
  }

  set (key, value, size = 0, ttl = this.ttl) {
    this.delete(key)
    if (size > this.maxBytes || this.limit < 1) return
    while (this.#items.size >= this.limit || this.#bytes + size > this.maxBytes) {
      this.delete(this.#items.keys().next().value)
    }
    this.#items.set(key, { value, size, until: Date.now() + ttl })
    this.#bytes += size
  }
}
