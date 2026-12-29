// 批次仅控制工作量和结果顺序，真正的 HTTP 并发限制在所有调用共享的请求入口。
export async function mapConcurrent (items, concurrency, worker) {
  const list = Array.isArray(items) ? items : [...items]
  const limit = Math.min(list.length, Math.max(1, Math.trunc(concurrency) || 1))
  const results = new Array(list.length)
  let next = 0
  async function run () {
    while (next < list.length) {
      const index = next++
      results[index] = await worker(list[index], index)
    }
  }
  await Promise.all(Array.from({ length: limit }, run))
  return results
}

const pending = new Map()

// 仅合并明确标记的只读操作，完成或失败后立即允许下一次查询。
export function singleFlight (key, run) {
  if (pending.has(key)) return pending.get(key)
  const job = Promise.resolve().then(run).finally(() => pending.delete(key))
  pending.set(key, job)
  return job
}

export function createPool (limit) {
  let active = 0
  const queue = []
  function dispatch () {
    while (queue.length && active < limit()) {
      const entry = queue.shift()
      entry.signal?.removeEventListener('abort', entry.cancel)
      active++
      entry.resolve()
    }
  }

  return async function execute (run, signal) {
    signal?.throwIfAborted()
    await new Promise((resolve, reject) => {
      const entry = { resolve, signal }
      entry.cancel = () => {
        queue.splice(queue.indexOf(entry), 1)
        reject(signal.reason)
      }
      signal?.addEventListener('abort', entry.cancel, { once: true })
      queue.push(entry)
      dispatch()
    })
    try {
      signal?.throwIfAborted()
      return await run()
    } finally {
      active--
      dispatch()
    }
  }
}

// 取消当前等待，不主动终止可能仍被其他请求复用的任务。
export async function withAbort (signal, run) {
  if (!signal) return run()
  signal.throwIfAborted()
  let cancel
  const stop = new Promise((resolve, reject) => {
    cancel = () => reject(signal.reason)
    signal.addEventListener('abort', cancel, { once: true })
  })
  try {
    return await Promise.race([run(), stop])
  } finally {
    signal.removeEventListener('abort', cancel)
  }
}
