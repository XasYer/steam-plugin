import { AsyncLocalStorage } from 'node:async_hooks'
import { pages } from '../../models/pictures/pages.js'
import { isDlcTarget, templateFiles } from './paths.js'

// 共用 common/sheet 的内置页面按名称匹配，DLC 自定义页面使用独立的完整路径。
const sheets = new Set([
  'subscriptions', 'bindings', 'roll', 'discovery', 'cart', 'client', 'api-stats',
  'reviews', 'online', 'store-pack', 'split-fiction'
])
const targets = new Set([...sheets, 'search', 'detail', 'group-stats', 'group-playing', 'group-status', 'price-watch'])
for (const { target } of pages.values()) targets.add(target)
const themes = new Map()
const rendering = new AsyncLocalStorage()

const reserved = new Set(['theme', 'config', 'ctx', 'tplFile', 'dlcResPath', 'pluResPath', 'defaultLayout', 'sys', 'pageGotoParams'])
const credential = /^(?:api_?key|(?:access_?|refresh_?)?token|cookies?|authorization|password|steamLoginSecure|session_?id)$/i

// 只由页面所属的 DLC 指定可公开的字段。空数组表示静态页面，不传递业务数据。
export function readThemePages (declaration = {}, root, settings = {}) {
  if (!declaration || typeof declaration !== 'object' || Array.isArray(declaration)) throw new Error('themePages 必须为对象')
  const result = new Map()
  for (const [name, fields] of Object.entries(declaration)) {
    templateFiles(root, name)
    if (!Array.isArray(fields)) throw new Error('themePages 的字段必须为数组 ' + name)
    for (const field of fields) {
      if (typeof field !== 'string' || !/^[a-zA-Z_]\w*$/.test(field) || field in Object.prototype) {
        throw new Error('themePages 包含无效字段 ' + name)
      }
      if (reserved.has(field) || credential.test(field) || settings[field]?.sensitive) {
        throw new Error('themePages 不允许公开保留或敏感字段 ' + name + '.' + field)
      }
    }
    result.set(name, [...new Set(fields)])
  }
  return result
}

// 嵌套的展示数据若夹带常见凭据，直接回退原图，不把内容写入主题日志。
function checkPublicData (value, seen = new WeakSet()) {
  if (!value || typeof value !== 'object' || ArrayBuffer.isView(value) || seen.has(value)) return
  seen.add(value)
  if (value instanceof Set) {
    for (const item of value) checkPublicData(item, seen)
    return
  }
  const entries = value instanceof Map ? value : Object.entries(value)
  for (const [key, item] of entries) {
    if (typeof key === 'string' && credential.test(key)) throw new Error('公开数据含凭据字段')
    if (typeof key === 'object') checkPublicData(key, seen)
    checkPublicData(item, seen)
  }
}

function copyPageData (source, fields) {
  if (!fields) return structuredClone(source)
  const visible = {}
  for (const field of fields) {
    if (Object.hasOwn(source, field)) visible[field] = source[field]
  }
  const data = structuredClone(visible)
  checkPublicData(data)
  return data
}

// 重载前先校验新声明和文件，避免拼错路径时卸载仍在工作的旧版本。
export function readTemplates (templates = {}, root) {
  if (!templates || typeof templates !== 'object' || Array.isArray(templates)) throw new Error('templates 必须为对象')
  const result = new Map()
  for (const [key, name] of Object.entries(templates)) {
    const target = pages.get(key)?.target || key
    if (!targets.has(target) && !isDlcTarget(target)) throw new Error('未知的主题界面 ' + key)
    if (result.has(target)) throw new Error('重复的主题界面 ' + target)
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

// 仅 ctx.render 传入当前页面的字段声明。主题内部的嵌套渲染始终走原版，避免递归。
export function findTemplate (path, params, options = {}) {
  if (!themes.size || rendering.getStore() || options.theme) return
  if (path.startsWith('dlc/')) {
    if (!options.themeFields) return
    const runtime = owner(path)
    if (runtime) return { runtime, target: path, name: themes.get(runtime).get(path), fields: options.themeFields }
    return
  }
  if (params.tplFile || options.draw) return
  const fallback = path === 'common/sheet' && sheets.has(params.sheet?.name) ? params.sheet.name : pages.get(path)?.target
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

// 主题模板共用原请求的截止时间，至少给原版渲染保留 12 秒。失败后不再逐个尝试低优先级主题。
export async function renderOverride ({ runtime, target, name, fields }, source, signal, deadline) {
  const end = Math.min(Date.now() + runtime.info.timeout, deadline - 12000)
  if (end <= Date.now() || !runtime.enabled()) return
  const active = runtime.controller.signal
  const label = '主题 ' + target
  try {
    return await rendering.run(true, () => runtime.measure(label, async () => {
      // 主题可自行修改颜色和排版，不会修改原版回退所用的数据。
      const data = copyPageData(source, fields)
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
    if (!active.aborted && !signal.aborted) runtime.services.logger.warn(label + ' 已回退到原模板，' + error.message)
  }
}
