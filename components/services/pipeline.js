import { AsyncLocalStorage } from 'node:async_hooks'

// 所有服务和指令共用一条调用规则。只在注册变化时重新匹配通配符。
const layers = new Set()
const plans = new Map()
const calls = new AsyncLocalStorage()

function matches (pattern, name) {
  if (!pattern.endsWith('.*')) return pattern === name
  const prefix = pattern.slice(0, -2)
  return name === prefix || name.startsWith(prefix + '.')
}

function plan (name) {
  if (!plans.has(name)) {
    const entries = [...layers].filter(item => matches(item.pattern, name))
    // 替换实现始终位于最内层，服务详情也按实际进入顺序展示。
    entries.sort((a, b) => Number(a.type === 'replace') - Number(b.type === 'replace') ||
      a.priority - b.priority || a.owner.localeCompare(b.owner))
    plans.set(name, entries)
  }
  return plans.get(name)
}

export function forgetPlan (name) {
  plans.delete(name)
}

export function attach (layer) {
  if (layer.type === 'replace' && [...layers].some(item => item.type === 'replace' && item.pattern === layer.pattern)) {
    throw new Error('服务已有替换实现 ' + layer.pattern)
  }
  layers.add(layer)
  plans.clear()
  return () => {
    layers.delete(layer)
    plans.clear()
  }
}

export function describeLayers (name) {
  if (!layers.size) return []
  return plan(name).filter(item => item.active()).map(({ owner, type, priority }) => ({ owner, type, priority }))
}

// 保持同步函数的同步返回值，包括 false、0 和空字符串。
function then (value, fn) {
  return typeof value?.then === 'function' ? value.then(fn) : fn(value)
}

export function stopped () {
  return Object.assign(new Error('扩展已停用，本次调用已取消'), { code: 'DLC_STOPPED' })
}

function invoke (layer, name, args, next, sync) {
  const current = calls.getStore()
  for (let frame = current; frame; frame = frame.parent) {
    if (frame.open && frame.name === name && frame.layer === layer) {
      throw new Error('服务重复进入 ' + name + '，请用 next 调用原实现')
    }
  }
  const frame = { name, layer, parent: current, open: true }
  const info = { name, signal: layer.signal }
  const call = (...values) => {
    if (!layer.active()) throw stopped()
    const result = calls.run(frame, () => layer.handler.apply(info, values))
    if (sync && typeof result?.then === 'function') {
      Promise.resolve(result).catch(() => {})
      throw new TypeError('同步服务不能返回 Promise ' + name)
    }
    return result
  }
  let used = false
  function proceed (...values) {
    if (used || !frame.open) throw new Error('next 只能在当前调用中执行一次')
    if (!layer.active()) throw stopped()
    used = true
    return calls.run(current, () => next(values.length ? values : args))
  }
  function run () {
    switch (layer.type) {
      case 'before':
        return then(call(...args), value => value === undefined ? proceed() : value)
      case 'after':
        return then(proceed(), result => then(call(result, ...args), value => value === undefined ? result : value))
      case 'extend': return call(proceed, ...args)
      case 'replace': return call(...args)
    }
  }
  try {
    const result = run()
    if (typeof result?.then === 'function') {
      return Promise.resolve(result).then(value => {
        if (!layer.active()) throw stopped()
        return value
      }).finally(() => { frame.open = false })
    }
    frame.open = false
    return result
  } catch (error) {
    frame.open = false
    throw error
  }
}

// 本次调用固定增强顺序，不向新版本重放消息或写操作。
export function execute (name, original, args, sync = false) {
  if (!layers.size) return original(...args)
  const matched = plan(name)
  if (!matched.length) return original(...args)
  const entries = matched.filter(item => item.active())
  let index = 0
  function next (values) {
    const layer = entries[index++]
    return layer ? invoke(layer, name, values, next, sync) : original(...values)
  }
  return next(args)
}
