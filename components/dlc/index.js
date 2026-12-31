import fs from 'node:fs'
import { join } from 'node:path'
import { Config, Version } from '#components'
import { help, setting } from '#models'
import { logger } from '#lib'
import { normalize, makeSettings, createCommands } from './definition.js'
import { cloneDlc, installTarget, pendingUpdate, repairPackages, updateCheckout } from './git.js'
import { bindHost, refreshHost } from './host.js'
import { readTemplates, readThemePages, registerTemplates, unregisterTemplates } from './templates.js'
import { idPattern, metadata, checkVersion, withTimeout, importDlcFile } from './loader.js'
import DlcRuntime from './runtime.js'

const root = join(Version.pluginPath, 'dlc')
let apps
let revision = 0

const registered = new Map()
const failures = new Map()
const unloaded = new Set()

export function dlcIds () {
  const ids = new Set(registered.keys())
  if (fs.existsSync(root)) {
    for (const dir of fs.readdirSync(root, { withFileTypes: true })) {
      if (dir.isDirectory() && idPattern.test(dir.name) && fs.existsSync(join(root, dir.name, 'index.js'))) ids.add(dir.name)
    }
  }
  return [...ids].sort()
}

// 先更新已知的依赖，互不依赖的目录仍按名称遍历。
export function dlcUpdateOrder () {
  const ids = new Set(dlcIds())
  const order = []
  function visit (id) {
    if (!ids.delete(id)) return
    for (const dep of registered.get(id)?.runtime.info.requires.keys() || []) visit(dep)
    order.push(id)
  }
  for (const id of ids) visit(id)
  return order
}

export function dlcStatus (id) {
  const entry = registered.get(id)
  if (!entry) return { id, status: failures.has(id) ? '加载失败' : '未加载', error: failures.get(id) }
  const { runtime, dlc, templates } = entry
  const enabled = Config.isDlcEnabled(id)
  let status = enabled ? '等待依赖' : '已停用'
  if (enabled && runtime.lastError) status = '运行异常'
  if (runtime.enabled()) status = '已启用'
  return {
    id, name: dlc.name, status, ...runtime.info, error: runtime.lastError,
    commands: dlc.commands?.length || 0, tasks: dlc.tasks?.length || 0, events: dlc.events?.length || 0,
    templates: [...templates.keys()], templatePriority: runtime.config?.templatePriority,
    themePages: [...runtime.themePages.keys()],
    stats: runtime.stats, logs: runtime.services.logs
  }
}

function dependents (id) {
  return [...registered.values()].filter(entry => entry.runtime.info.requires.has(id))
}

async function notifyDependents (id) {
  for (const entry of dependents(id)) await entry.refresh()
}

function prepare (id, dlc, info, token, pending) {
  const file = 'dlc_' + id
  if (!registered.has(id) && (Object.hasOwn(apps, file) || Object.hasOwn(setting.cfgSchema, file))) throw new Error('重复的 DLC ' + id)
  const resources = join(root, id, 'resources')
  const templates = readTemplates(dlc.templates, resources)
  const themePages = readThemePages(dlc.themePages, resources, dlc.settings)
  const settings = makeSettings(dlc, file, templates.size)
  const runtime = new DlcRuntime(id, dlc, info, token)
  runtime.themePages = themePages
  runtime.available = () => [...info.requires.keys()].every(dep => registered.get(dep)?.runtime.enabled())
  runtime.onStatus = () => notifyDependents(id)
  const { classes, list } = createCommands(dlc, file, apps, runtime)
  runtime.commands = Object.values(classes).flatMap(app => app.definition.apps)

  const title = 'DLC · ' + dlc.name
  const group = { group: title, enabled: runtime.enabled, list }
  // 停用或等待依赖的新版尚未执行启动钩子，验证通过后才清除旧配置项。
  runtime.onReady = async () => {
    if (!pending) return
    Config.syncDlcTemplate(file, settings)
    await pending.finish()
    pending = undefined
  }

  async function refresh () {
    if (registered.get(id) !== record) return
    const error = await runtime.refresh()
    if (!error || runtime.disposed) return error
    try {
      if (!runtime.active && Config.isDlcEnabled(id)) Config.writeDlcEnabled(id, false)
      if (pending) {
        const version = await pending.rollback()
        pending = undefined
        await install(id, [], ++revision)
        const message = '已回退到 ' + version + '，' + error.message
        registered.get(id).runtime.services.logger.warn(message)
        return new Error(message)
      }
    } catch (recovery) {
      logger.error('DLC ' + id + ' 恢复失败', recovery.message)
      return new Error(error.message + '，恢复失败，' + recovery.message)
    }
    return error
  }

  function publish () {
    // 钩子写回自己的配置时只排队，等待当前钩子返回后再处理。
    Config.registerDlc(file, settings, () => runtime.updating ? runtime.refresh() : serial(refresh), !!pending)
    setting.cfgSchema[file] = { title, dlc: true, cfg: settings }
    registerTemplates(runtime, templates)
    if (list.length) help.helpList.push(group)
  }
  async function dispose () {
    unregisterTemplates(runtime)
    try {
      await runtime.destroy()
    } finally {
      Config.unregisterDlc(file)
      delete setting.cfgSchema[file]
      const index = help.helpList.indexOf(group)
      if (index !== -1) help.helpList.splice(index, 1)
    }
  }
  async function start () {
    try {
      publish()
      await runtime.start()
    } catch (error) {
      await dispose()
      throw error
    }
  }
  const restore = () => runtime.disposed ? start() : undefined

  // 支持宿主卸载和热更新失败后的恢复。无指令的任务、事件或主题 DLC 也保留一个空应用。
  const record = { id, dlc, runtime, templates, classes, start, dispose, refresh }
  classes[file].prototype.init = async function () {
    if (registered.get(id) !== record) return
    await restore()
    this.addCleanup?.(async () => {
      if (registered.get(id) === record) await dispose()
    }, async () => {
      if (registered.get(id) === record) await restore()
    })
  }
  return record
}

async function activate (entry) {
  await entry.start()
  registered.set(entry.id, entry)
  Object.assign(apps, entry.classes)
  failures.delete(entry.id)
  unloaded.delete(entry.id)
  await notifyDependents(entry.id)
}

async function detach (entry) {
  registered.delete(entry.id)
  for (const key of Object.keys(entry.classes)) delete apps[key]
  await notifyDependents(entry.id)
  try {
    await entry.dispose()
  } catch (error) {
    logger.error('卸载 DLC ' + entry.id + ' 时清理失败', error.message)
  }
}

async function install (id, stack = [], token = 0, rollback) {
  if (typeof id !== 'string' || !idPattern.test(id)) throw new Error('无效的 DLC 目录名')
  const pending = await pendingUpdate(root, id)
  try {
    await loadEntry(id, stack, token, rollback, pending)
  } catch (error) {
    // 停用期间更新后若直接重启，首次加载也应能回到可用版本。
    if (!pending || rollback || registered.has(id)) throw error
    const version = await pending.rollback()
    await loadEntry(id, stack, ++revision)
    logger.warn('DLC ' + id + ' 启动失败，已回退到 ' + version, error.message)
  }
}

async function loadEntry (id, stack, token, rollback, pending) {
  const old = registered.get(id)
  if (stack.includes(id)) throw new Error('循环依赖 ' + [...stack, id].join(' → '))
  const path = join(root, id, 'index.js')
  if (!fs.existsSync(path)) throw new Error('缺少 DLC ' + id)
  const mod = await withTimeout(() => importDlcFile(path, token), 10000, '导入 ' + id)
  const dlc = normalize(mod, 'dlc_' + id)
  const info = metadata(dlc)
  // 已加载的依赖也要检查整条路径，避免重载时引入环。
  const checkCycle = (dep, visited) => {
    if (visited.includes(dep)) throw new Error('循环依赖 ' + [...visited, dep].join(' → '))
    for (const child of registered.get(dep)?.runtime.info.requires.keys() || []) checkCycle(child, [...visited, dep])
  }
  for (const [dep, minimum] of info.requires) {
    checkCycle(dep, [...stack, id])
    if (unloaded.has(dep)) continue
    if (!token && failures.has(dep)) throw new Error('依赖 ' + dep + ' 加载失败，' + failures.get(dep))
    if (!registered.has(dep)) await install(dep, [...stack, id], token)
    checkVersion(dep, registered.get(dep).runtime.info.version, minimum)
  }
  for (const child of dependents(id)) checkVersion(id, info.version, child.runtime.info.requires.get(id))
  const next = prepare(id, dlc, info, token, pending)
  const cfgPath = join(Version.pluginPath, 'config', 'config', 'dlc_' + id + '.yaml')
  const backup = fs.existsSync(cfgPath) && fs.readFileSync(cfgPath)
  if (old) await detach(old)
  try {
    await activate(next)
  } catch (error) {
    if (backup) fs.writeFileSync(cfgPath, backup)
    else fs.rmSync(cfgPath, { force: true })
    await rollback?.()
    if (old) await activate(old)
    throw error
  }
  logger.info('已加载 DLC ' + dlc.name + '（' + (dlc.commands?.length || 0) + ' 条指令）')
}

let operation = Promise.resolve()
function serial (fn) {
  const next = operation.then(async () => {
    const before = Object.values(apps)
    try {
      return await fn()
    } finally {
      const after = Object.values(apps)
      if (before.length !== after.length || before.some((app, i) => app !== after[i])) await refreshHost(apps)
    }
  })
  operation = next.catch(() => {})
  return next
}

export function unloadDlc (id) {
  return serial(async () => {
    const entry = registered.get(id)
    if (!entry) return false
    unloaded.add(id)
    await detach(entry)
    return true
  })
}

export function reloadDlc (id) {
  return serial(async () => {
    try {
      await install(id, [], ++revision)
    } catch (error) {
      if (!registered.has(id) && idPattern.test(id) && fs.existsSync(join(root, id, 'index.js'))) failures.set(id, error.message)
      throw error
    }
  })
}

export function installDlc (source, alias) {
  return serial(async () => {
    const target = installTarget(source, alias)
    if (registered.has(target.id)) throw new Error('该 DLC 已加载，请使用 #steam更新DLC ' + target.id)
    await cloneDlc(root, target, () => install(target.id, [], ++revision))
    return dlcStatus(target.id)
  })
}

function reloadInstalled (id) {
  return async rollback => {
    // 已卸载的扩展只更新磁盘文件，停用状态则由原有 YAML 保留。
    if (registered.has(id) || failures.has(id)) await install(id, [], ++revision, rollback)
  }
}

export function installDlcPackages (id) {
  return serial(async () => {
    const manager = await repairPackages(root, id, reloadInstalled(id))
    return { manager, ...dlcStatus(id) }
  })
}

export function updateDlc (id) {
  return serial(async () => {
    const result = await updateCheckout(root, id, reloadInstalled(id))
    return { ...result, ...dlcStatus(id) }
  })
}

export function setDlcEnabled (id, enabled) {
  return serial(async () => {
    const entry = registered.get(id)
    if (!entry) throw new Error('DLC 尚未加载')
    Config.writeDlcEnabled(id, enabled)
    const error = await entry.refresh()
    if (error) throw error
  })
}

export function bindDlcManager (app, instance) {
  const seen = new Set(registered.values())
  const added = () => [...registered.values()].filter(entry => !seen.has(entry))
  bindHost(app, apps, instance, async () => {
    for (const entry of added()) await entry.dispose()
  }, async () => {
    for (const entry of added()) if (entry.runtime.disposed) await entry.start()
  })
}

export async function loadDlc (registry) {
  apps = registry
  let ids
  try {
    ids = dlcIds()
  } catch (error) {
    logger.warn('读取 DLC 目录失败', error.message)
    return
  }
  for (const id of ids) {
    if (registered.has(id)) continue
    try {
      await install(id)
    } catch (error) {
      failures.set(id, error.message)
      logger.error('跳过 DLC ' + id, error.message)
    }
  }
}
