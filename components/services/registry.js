import { isAsyncFunction, isModuleNamespaceObject } from 'node:util/types'
import { attach, describeLayers, execute, forgetPlan, stopped } from './pipeline.js'

const catalog = new Map()
const builtin = { id: 'core', active: () => true }
const protectedRoots = new Set(['command', 'hook', 'db', 'cache', 'logger'])
const reserved = new Set(['__proto__', 'prototype', 'constructor', 'then'])

// 名称区分大小写。命令、流程事件和普通方法分开，避免通过 use 绕过权限检查。
function check (name, wildcard = false) {
  const value = wildcard && name?.endsWith?.('.*') ? name.slice(0, -2) : name
  if (typeof value !== 'string' || !value || value.split('.').some(key => !key || /[\s*]/.test(key) || reserved.has(key))) {
    throw new Error('无效的服务名 ' + name)
  }
}

function measure (entry, call) {
  const started = performance.now()
  const finish = () => {
    entry.calls++
    entry.total += performance.now() - started
  }
  try {
    const value = call()
    if (typeof value?.then === 'function') {
      return Promise.resolve(value).then(result => {
        finish()
        if (entry.scope.signal?.aborted) {
          entry.errors++
          throw stopped()
        }
        return result
      }, error => {
        entry.errors++
        finish()
        throw error
      })
    }
    finish()
    return entry.async ? Promise.resolve(value) : value
  } catch (error) {
    entry.errors++
    finish()
    if (entry.async) return Promise.reject(error)
    throw error
  }
}

function put (name, kind, scope, locked = false) {
  if (catalog.has(name)) throw new Error('服务已注册 ' + name)
  const entry = { name, kind, scope, locked, calls: 0, errors: 0, total: 0 }
  catalog.set(name, entry)
  scope.cleanups?.add(() => {
    if (catalog.get(name) !== entry) return
    catalog.delete(name)
    forgetPlan(name)
  })
  return entry
}

function call (entry, original, args) {
  return measure(entry, () => entry.locked || entry.restored || entry.skip?.(entry.name, args)
    ? original(...args)
    : execute(entry.name, original, args, entry.sync))
}

// 用户可见的错误还要脱敏提供者自己的 sensitive 字段。原错误未涉及密钥时保留它的类型与状态码。
function protect (scope, handler) {
  if (!scope.redact) return handler
  function rethrow (error) {
    const message = scope.redact(error)
    if (message === (error?.message ?? error)) throw error
    throw new Error(message)
  }
  return function (...args) {
    try {
      const result = handler.apply(this, args)
      return typeof result?.then === 'function' ? Promise.resolve(result).catch(rethrow) : result
    } catch (error) {
      rethrow(error)
    }
  }
}

function flag (rule, name, fn) {
  return typeof rule === 'function' ? rule(name, fn) : !!rule
}

function method (name, fn, receiver, scope, policy) {
  // 同一方法也可能被模块内部直接调用，在定义处已注册的入口直接复用。
  if (scope === builtin && catalog.get(name)?.value === fn) return fn
  const entry = put(name, 'method', scope, flag(policy.locked, name, fn))
  entry.sync = flag(policy.sync, name, fn)
  // 即使增强直接返回缓存值，依赖 .then/.catch 的原调用方也仍会得到 Promise。
  entry.async = isAsyncFunction(fn) || flag(policy.async, name, fn)
  const handler = protect(scope, fn)
  entry.run = (...args) => {
    if (scope.signal?.aborted) throw stopped()
    return handler.apply(receiver, args)
  }
  entry.skip = policy.skip
  // 已被解构的函数也从当前注册表取实现，卸载后不会继续调用旧客户端。
  function invoke (...args) {
    const current = catalog.get(name)
    if (!current?.run || !current.scope.active()) throw new Error('服务不可用 ' + name)
    return call(current, current.run, args)
  }
  // 现有接口测试指令会读取原函数签名，尤其要保留对授权参数的检查。
  Object.defineProperties(invoke, { name: { value: fn.name }, length: { value: fn.length } })
  if (name.startsWith('api.')) Object.defineProperty(invoke, 'toString', { value: () => fn.toString() })
  entry.value = invoke
  return invoke
}

// 读取自定义对象及其原型方法。不触发 getter，也不把类实例上的连接和内部字段复制到服务中。
function providerMethods (source) {
  const methods = new Map()
  const plain = [Object.prototype, null].includes(Object.getPrototypeOf(source))
  for (let obj = source; obj && obj !== Object.prototype; obj = Object.getPrototypeOf(obj)) {
    for (const [key, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(obj))) {
      if (key === 'constructor' || methods.has(key)) continue
      const { value } = descriptor
      const nested = plain && value && Object.getPrototypeOf(value) === Object.prototype
      if (typeof value !== 'function' && !nested) continue
      check(key)
      if (key.includes('.')) throw new Error('服务方法名不能包含点号 ' + key)
      methods.set(key, value)
    }
  }
  return methods
}

// 内置模块的配置和数组等数据保持原有对象和引用。
function group (name, source, scope, policy, parents = new Set()) {
  if (parents.has(source)) throw new Error('服务存在循环引用 ' + name)
  parents.add(source)
  const entry = put(name, 'group', scope)
  const view = Object.create(null)
  const members = scope === builtin ? Object.entries(source) : providerMethods(source)
  if (scope !== builtin && !members.size) throw new Error('服务没有可调用的方法 ' + name)
  for (const [key, value] of members) {
    const path = name + '.' + key
    if (typeof value === 'function') view[key] = method(path, value, source, scope, policy)
    else if (scope !== builtin || isModuleNamespaceObject(value)) view[key] = group(path, value, scope, policy, parents)
    else view[key] = value
  }
  parents.delete(source)
  entry.value = Object.freeze(view)
  return entry.value
}

export function service (name, source, policy = {}) {
  return typeof source === 'function'
    ? method(name, source, undefined, builtin, policy)
    : group(name, source, builtin, policy)
}

export function lookup (name) {
  const entry = catalog.get(name)
  if (entry?.scope.active()) return entry.value
  if (entry || name.includes('.') || ['command', 'hook'].includes(name)) return
  // 直接从独立文件注册的下载、推送方法也可以按命名空间读取。
  const view = Object.create(null)
  const start = name.length + 1
  for (const item of catalog.values()) {
    if (!item.name.startsWith(name + '.') || item.name.includes('.', start) || !item.scope.active()) continue
    view[item.name.slice(start)] = item.value
  }
  if (Object.keys(view).length) return Object.freeze(view)
}

function provide (scope, name, source) {
  check(name)
  if (protectedRoots.has(name.split('.')[0]) || name.startsWith('steam-auth.')) throw new Error('保留的服务名 ' + name)
  if (!source || !['function', 'object'].includes(typeof source) || Array.isArray(source)) throw new Error('服务需要函数或对象')
  for (const path of catalog.keys()) {
    if (path === name || name.startsWith(path + '.') || path.startsWith(name + '.')) throw new Error('服务已注册 ' + name)
  }
  // 登录会话包含凭据，不能进入通用拦截链。
  const policy = { locked: name === 'steam-auth' }
  // 整体提交。即使开发者捕获了注册错误，也不会残留半个服务。
  const pending = { ...scope, cleanups: new Set() }
  try {
    const result = typeof source === 'function'
      ? method(name, source, undefined, pending, policy)
      : group(name, source, pending, policy)
    for (const cleanup of pending.cleanups) scope.cleanups.add(cleanup)
    return result
  } catch (error) {
    for (const cleanup of pending.cleanups) cleanup()
    throw error
  }
}

export function describe (prefix = '') {
  const result = []
  for (const entry of catalog.values()) {
    const { name, kind, scope, locked, calls, errors, total } = entry
    if (!scope.active() || (prefix && name !== prefix && !name.startsWith(prefix + '.'))) continue
    const layers = locked || kind === 'group' ? [] : describeLayers(name)
    result.push({ name, kind, owner: scope.id, locked, sync: !!entry.sync, layers, restored: !!entry.restored, calls, errors, total })
  }
  return result.sort((a, b) => a.name.localeCompare(b.name))
}

function intercept (scope, type, pattern, handler, { priority = 100 } = {}) {
  check(pattern, type !== 'replace')
  if (!Number.isFinite(priority)) throw new Error('服务优先级必须是有限数字')
  const target = catalog.get(pattern)
  if (!target && !pattern.endsWith('.*')) throw new Error('未知服务或指令 ' + pattern)
  if (target?.locked) throw new Error('服务不允许拦截 ' + pattern)
  if (target?.kind === 'group') {
    if (type !== 'replace' || !handler || typeof handler !== 'object') throw new Error('请指定服务方法或使用 ' + pattern + '.*')
    const releases = []
    try {
      for (const key of Object.keys(target.value)) {
        if (typeof target.value[key] !== 'function') throw new Error('请按方法替换 ' + pattern)
        if (typeof handler[key] !== 'function') throw new Error('缺少服务方法 ' + key)
        releases.push(intercept(scope, type, pattern + '.' + key, handler[key].bind(handler), { priority }))
      }
    } catch (error) {
      for (const release of releases) release()
      throw error
    }
    return () => releases.forEach(release => release())
  }
  if (typeof handler !== 'function') throw new Error('服务处理器必须是函数')
  if (target?.sync && isAsyncFunction(handler)) throw new TypeError('同步服务不能使用异步拦截器 ' + pattern)
  const remove = attach({
    type, pattern, handler: protect(scope, handler), priority, owner: scope.id, active: scope.active, signal: scope.signal
  })
  scope.cleanups.add(remove)
  return () => {
    scope.cleanups.delete(remove)
    remove()
  }
}

// 生命周期与本轮启用信号绑定。旧版异步回调无权向重新加载的同名 DLC 注册服务。
export function createScope (id, signal, { active = builtin.active, local = {}, redact, commands } = {}) {
  const cleanups = new Set()
  const scope = { id, signal, active: () => !signal.aborted && active(), cleanups, redact }
  signal.throwIfAborted()
  signal.addEventListener('abort', () => {
    for (const cleanup of cleanups) cleanup()
    cleanups.clear()
  }, { once: true })
  registerCommands(commands, scope)
  const register = fn => (...args) => {
    signal.throwIfAborted()
    return fn(...args)
  }
  const use = name => {
    check(name)
    const [root, ...parts] = name.split('.')
    if (root === 'steam-auth') {
      const auth = lookup(root)
      if (!auth) return
      const { accountIds, count, hasLogin } = auth
      const view = { accountIds, count, hasLogin }
      if (!parts.length) return view
      if (parts.length === 1 && Object.hasOwn(view, parts[0])) return view[parts[0]]
      return
    }
    if (!Object.hasOwn(local, root)) return lookup(name)
    let value = local[root]
    for (const key of parts) {
      if (!value || !Object.hasOwn(value, key)) return
      value = value[key]
    }
    return value
  }
  const api = {
    use, services: describe,
    has: name => use(name) !== undefined || (name.startsWith('command.') && !!catalog.get(name)?.scope.active()),
    provide: register((name, value) => provide(scope, name, value)),
    hook: register((name, fn, options) => {
      const path = 'hook.' + name
      if (catalog.get(path)?.kind !== 'hook') throw new Error('未知流程事件 ' + name)
      if (typeof fn !== 'function') throw new Error('流程处理器必须是函数')
      return intercept(scope, 'before', path, async function (event) {
        const value = await fn.call(this, event)
        if (!name.startsWith('binding.after') && value !== true) return value
      }, options)
    })
  }
  for (const type of ['before', 'after', 'extend', 'replace']) {
    api[type] = register((...args) => intercept(scope, type, ...args))
  }
  return api
}

// 指令只允许由 App 分发，不能用 ctx.use 直接取得处理函数。
export function registerCommands (commands = [], scope = builtin) {
  for (const { path, locked } of commands) {
    // 宿主可能只重新加载应用入口，复用原来的模块和注册表。
    if (scope === builtin && catalog.get(path)?.kind === 'command') continue
    put(path, 'command', scope, locked)
  }
}

export function dispatchCommand (name, original, args, locked) {
  const entry = catalog.get(name)
  if (locked) return entry ? measure(entry, () => original(...args)) : original(...args)
  return entry ? call(entry, original, args) : execute(name, original, args)
}

for (const name of ['before', 'verify', 'after', 'beforeUnbind', 'afterUnbind']) {
  put('hook.binding.' + name, 'hook', builtin)
}

export function hook (name, data) {
  const entry = catalog.get('hook.' + name)
  if (!entry) throw new Error('未知流程事件 ' + name)
  return call(entry, () => undefined, [data])
}

// 主人可临时绕开单个目标的全部增强，不删除提供者，也不影响同一通配规则的其他目标。
export function restore (name, enabled) {
  const entry = catalog.get(name)
  if (!entry?.scope.active() || entry.locked || entry.kind === 'group') return false
  entry.restored = !enabled
  return true
}
