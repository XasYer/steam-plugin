import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Version } from '#components'
import { logger } from '#lib'

let manager
let initial
let forwarding = []

// 只跟踪 DLC 应用。宿主中的内置指令、管理应用和其他插件始终保持原样。
function extensions (registry) {
  return Object.entries(registry).filter(([key]) => key.startsWith('dlc_')).map(([, cls]) => cls)
}

// 宿主通常在启动时复制 apps，需要同步刷新正在使用的规则。
export function bindHost (app, registry, instance, dispose, restore) {
  manager = app
  initial = new Set(extensions(registry))
  clearForwarding()
  instance.addCleanup?.(dispose, restore)
}

function clearForwarding () {
  const rules = new manager().rule
  for (const rule of forwarding) {
    const i = rules.indexOf(rule)
    if (i !== -1) rules.splice(i, 1)
    delete manager.prototype[rule.fnc]
  }
  forwarding = []
}

// DLC 的定时器和事件由 runtime 管理，热加载只需替换消息分发表。
// 在临时数组中构造并排序，失败时原表及宿主的清理回调都还在。
function syncRules (loader, key, classes) {
  if (!loader.priority.some(row => row.key === key && row.class === manager)) return false
  const next = new Set(classes)
  const rows = loader.priority.filter(row => row.key !== key || !initial.has(row.class) || next.has(row.class))
  const present = new Set(rows.filter(row => row.key === key).map(row => row.class))
  for (const cls of classes) {
    if (present.has(cls)) continue
    const plugin = new cls()
    rows.push({ plugin, class: cls, key, name: plugin.name, priority: plugin.priority, namespace: plugin.namespace || key })
  }
  rows.sort((a, b) => a.priority - b.priority)
  const delta = rows.length - loader.priority.length
  clearForwarding()
  loader.priority = rows
  if (loader.pluginCountMap?.has(key)) loader.pluginCountMap.set(key, loader.pluginCountMap.get(key) + delta)
  if (typeof loader.pluginCount === 'number') loader.pluginCount += delta
  initial = next
  return true
}

export async function refreshHost (apps) {
  if (!manager) return
  const classes = extensions(apps)
  const file = join(Version.BotPath, 'lib', 'plugins', 'loader.js')
  if (Version.BotName === 'Trss-Yunzai' && existsSync(file)) {
    try {
      const { default: loader } = await import(pathToFileURL(file).href)
      const entry = loader.priority?.find(row => row.class === manager)
      if (entry && loader.withPluginOperation && await loader.withPluginOperation(entry.key, () => syncRules(loader, entry.key, classes))) return
    } catch (error) {
      logger.warn('宿主刷新失败，使用 DLC 管理应用转发新增规则', error.message)
    }
  }

  // 没有重载接口的宿主通过已注册的管理应用转发新增规则。
  clearForwarding()
  const rules = new manager().rule
  const additions = classes.filter(cls => cls !== manager && !initial.has(cls))
    .map(cls => new cls()).sort((a, b) => a.priority - b.priority)
  for (const app of additions) {
    for (const rule of [...app.rule]) {
      const fnc = 'dlcForward' + forwarding.length
      const proxy = { ...rule, fnc }
      manager.prototype[fnc] = e => app[rule.fnc](e)
      forwarding.push(proxy)
      rules.push(proxy)
    }
  }
}
