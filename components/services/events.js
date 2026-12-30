import { withAbort } from '../../models/utils/pool.js'

// 汇总型事件和写入完成通知不允许短路。单个扩展失败不能阻止其他扩展收到通知。
const listeners = new Map([
  'binding.badges', 'binding.removed', 'stats.user', 'push.list', 'push.run'
].map(name => [name, new Set()]))

export const eventNames = [...listeners.keys()]

export function listen (name, scope, handler, { priority = 100 } = {}) {
  if (!Number.isFinite(priority)) throw new Error('事件优先级必须是有限数字')
  const entries = listeners.get(name)
  const item = { scope, handler, priority }
  const remove = () => {
    entries.delete(item)
    scope.cleanups.delete(remove)
  }
  entries.add(item)
  scope.cleanups.add(remove)
  return remove
}

export async function collect (name, data = {}) {
  const entries = listeners.get(name)
  const event = Object.freeze(data)
  const ordered = [...entries].sort((a, b) => a.priority - b.priority || a.scope.id.localeCompare(b.scope.id))
  const results = await Promise.all(ordered.map(async item => {
    const { scope, handler } = item
    if (!scope.active() || !entries.has(item)) return
    try {
      const { signal } = scope
      return await withAbort(signal, () => handler.call({ name: 'hook.' + name, signal }, event))
    } catch (error) {
      if (scope.active()) scope.report?.('error', name + ' 处理失败 ' + (error?.message || error))
    }
  }))
  // 等待其他提供者时也可能发生重载，汇总前再核验一次原来的注册。
  return results.filter((value, index) => value != null && entries.has(ordered[index]) && ordered[index].scope.active())
}
