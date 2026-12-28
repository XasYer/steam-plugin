import { LruCache } from '../utils/cache.js'
import { downloadAsset } from '../utils/assets.js'

// 只保存解码成功的压缩数据，不长期持有高分辨率位图。
const cache = new LruCache(128, 30 * 60 * 1000, 16 * 1024 * 1024)
const downloads = new Map()

// 每个渲染任务可独立取消，最后一个使用方退出时再中止共享下载。
async function sharedBuffer (url, signal) {
  signal?.throwIfAborted()
  let job = downloads.get(url)
  if (!job) {
    const controller = new AbortController()
    job = { controller, users: 0 }
    job.promise = downloadAsset(url, { signal: controller.signal }).then(({ data }) => Buffer.isBuffer(data) ? data : Buffer.from(data))
      .finally(() => {
        if (downloads.get(url) === job) downloads.delete(url)
      })
    downloads.set(url, job)
  }
  job.users++
  let cancel
  try {
    if (!signal) return await job.promise
    const cancelled = new Promise((resolve, reject) => {
      cancel = () => reject(signal.reason)
      signal.addEventListener('abort', cancel, { once: true })
    })
    return await Promise.race([job.promise, cancelled])
  } finally {
    if (cancel) signal.removeEventListener('abort', cancel)
    if (--job.users === 0 && downloads.get(url) === job) {
      downloads.delete(url)
      job.controller.abort()
    }
  }
}

export async function remoteImage (url, options, signal, decode) {
  const fallback = url.replace(/^https:\/\/shared\.akamai\.steamstatic\.com\//, 'https://shared.fastly.steamstatic.com/')
  for (const source of new Set([url, fallback])) {
    if (signal?.aborted) return null
    const cached = cache.get(source)
    try {
      const data = cached || await sharedBuffer(source, signal)
      const image = await decode(data, options)
      if (!image) continue
      // 命中时只更新淘汰顺序，避免频繁访问让旧头像永不过期。
      if (!cached && data.byteLength <= 2 * 1024 * 1024) cache.set(url, data, data.byteLength)
      return image
    } catch {
      if (signal?.aborted) return null
      if (cached && cache.get(source) === cached) cache.delete(source)
    }
  }
  return null
}
