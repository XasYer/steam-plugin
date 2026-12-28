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
    const entry = this.#items.get(key)
    if (!entry) return
    if (entry.until <= Date.now()) {
      this.delete(key)
      return
    }
    this.#items.delete(key)
    this.#items.set(key, entry)
    return entry.value
  }

  delete (key) {
    const entry = this.#items.get(key)
    if (!entry) return
    this.#items.delete(key)
    this.#bytes -= entry.size
  }

  set (key, value, size = 0) {
    this.delete(key)
    if (size > this.maxBytes || this.limit < 1) return
    while (this.#items.size >= this.limit || this.#bytes + size > this.maxBytes) {
      this.delete(this.#items.keys().next().value)
    }
    this.#items.set(key, { value, size, until: Date.now() + this.ttl })
    this.#bytes += size
  }
}
