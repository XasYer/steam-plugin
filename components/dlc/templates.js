import { AsyncLocalStorage } from 'node:async_hooks'
import { statSync } from 'node:fs'
import { join } from 'node:path'

// 只接受内置界面。共用 common/sheet 的页面按各自的名称匹配，避免影响其他 DLC 的自定义图片。
const pages = new Map([
  ['help/index', 'help'], ['setting/index', 'settings'], ['help/version-info', 'version'],
  ['info/index', 'status'], ['inventory/gallery', 'inventory'], ['inventory/image', 'poster'],
  ['inventory/index', 'list'], ['inventory/recent', 'recent'], ['inventory/wishlist', 'wishlist'],
  ['push/index', 'push'], ['group/index', 'group'], ['store/index', 'store'],
  ['charts/index', 'charts'], ['discounts/index', 'discounts'], ['achievement/index', 'achievement']
])
const sheets = new Set([
  'subscriptions', 'bindings', 'roll', 'discovery', 'cart', 'client', 'api-stats',
  'reviews', 'online', 'store-pack', 'split-fiction'
])
const targets = new Set([...pages.values(), ...sheets, 'search', 'detail', 'group-stats', 'group-playing', 'group-status', 'price-watch'])
const themes = new Map()
const rendering = new AsyncLocalStorage()

export function templateFiles (root, name) {
  if (typeof name !== 'string' || !/^[\w-]+(?:\/[\w-]+)*$/.test(name)) throw new Error('无效的 DLC 模板路径')
  const file = ext => {
    const path = join(root, name + ext)
    return statSync(path, { throwIfNoEntry: false })?.isFile() ? path : undefined
  }
  const html = file('.html')
  const canvas = file('.canvas.js')
  if (!html && !canvas) throw new Error('未找到 DLC 模板 ' + name)
  return { html, canvas }
}

// 重载前先校验新声明和文件，避免拼错路径时卸载仍在工作的旧版本。
export function readTemplates (templates = {}, root) {
  if (!templates || typeof templates !== 'object' || Array.isArray(templates)) throw new Error('templates 必须为对象')
  const result = new Map()
  for (const [key, name] of Object.entries(templates)) {
    const target = pages.get(key) || key
    if (!targets.has(target)) throw new Error('未知的内置界面 ' + key)
    if (result.has(target)) throw new Error('重复的内置界面 ' + target)
    templateFiles(root, name)
    result.set(target, name)
  }
  return result
}

export function registerTemplates (runtime, templates) {
  if (templates.size) themes.set(runtime, templates)
}

export function unregisterTemplates (runtime) {
  themes.delete(runtime)
}

// 模板返回的错误文本或其他消息不能替代图片，尤其不能被定时推送当作生成成功。
export function isThemeImage (value) {
  return value?.type === 'image' || (Buffer.isBuffer(value) && value.length > 0)
}

function owner (target) {
  let best
  for (const [runtime, entries] of themes) {
    if (!entries.has(target) || !runtime.enabled()) continue
    const priority = runtime.config.templatePriority
    if (!best || priority < best.config.templatePriority ||
      (priority === best.config.templatePriority && runtime.id < best.id)) best = runtime
  }
  return best
}

// 指定单页的模板优先于整类模板。已在主题中调用内置渲染器时，直接使用原版，避免递归。
export function findTemplate (path, params) {
  if (!themes.size || rendering.getStore() || params.tplFile) return
  const fallback = path === 'common/sheet' && sheets.has(params.sheet?.name) ? params.sheet.name : pages.get(path)
  if (!fallback) return
  let target = fallback
  if (fallback === 'store') target = params.games ? 'search' : 'detail'
  if (fallback === 'group') target = params.page?.boards ? 'group-stats' : params.page?.playing ? 'group-playing' : 'group-status'
  if (fallback === 'wishlist' && params.watch) target = 'price-watch'
  const runtime = owner(target) || (target !== fallback && owner(fallback))
  if (!runtime) return
  const entries = themes.get(runtime)
  return { runtime, target, name: entries.get(target) || entries.get(fallback) }
}

// 主题模板共用原请求的截止时间，至少给内置渲染保留 12 秒。失败后不再逐个尝试低优先级主题。
export async function renderOverride ({ runtime, target, name }, source, signal, deadline) {
  const end = Math.min(Date.now() + runtime.info.timeout, deadline - 12000)
  if (end <= Date.now() || !runtime.enabled()) return
  const active = runtime.controller.signal
  const label = '主题 ' + target
  try {
    return await rendering.run(true, () => runtime.measure(label, async () => {
      // 主题可自行修改颜色和排版，不会修改原版回退所用的数据。
      const data = structuredClone(source)
      const config = {}
      for (const [key, item] of Object.entries(runtime.dlc.settings || {})) {
        if (!item.sensitive) config[key] = structuredClone(runtime.config[key])
      }
      data.theme = { id: runtime.id, target, config }
      const result = await runtime.services.renderTheme(name, data, {
        signal: AbortSignal.any([signal, active]), deadline: end
      })
      if (active.aborted || !runtime.enabled()) return
      if (!isThemeImage(result)) throw new Error('未返回图片')
      return result
    }))
  } catch (error) {
    if (!active.aborted && !signal.aborted) runtime.services.logger.warn(label + ' 已回退到内置模板，' + error.message)
  }
}
