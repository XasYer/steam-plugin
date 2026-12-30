import _ from 'lodash'
import { App, Config } from '#components'
import { help, setting } from '#models'

function checkName (name) {
  if (typeof name !== 'string' || !name || /[#\s]/.test(name) || name in Object.prototype) {
    throw new Error(`无效的名称 ${name}`)
  }
  return name
}

export function makeSettings (dlc, file, hasTemplates) {
  const { name, settings = {}, commands = [], cfg: defaults = {} } = dlc
  checkName(name)
  checkCfg(defaults)
  if (!Array.isArray(commands)) throw new Error('commands 必须为数组')
  if (!hasTemplates && !commands.length && !dlc.tasks?.length && !dlc.events?.length && !dlc.init && !dlc.enable) {
    throw new Error('没有声明指令、任务、事件、主题或启动钩子')
  }
  const cfg = { enabled: { key: name, title: name, type: 'boolean', def: true, desc: '启用该 DLC 的指令、帮助、任务和事件' } }
  if (hasTemplates) {
    const { templatePriority = 100 } = dlc
    if (!Number.isFinite(templatePriority)) throw new Error('templatePriority 必须为有限数字')
    cfg.enabled.desc = '启用该 DLC 及其界面主题'
    cfg.templatePriority = setting.dlcSetting({
      key: name + '主题优先级', def: templatePriority, desc: '同一界面优先使用数字较小的主题，数字相同时按目录名排序'
    })
  }
  for (const [field, item] of Object.entries(settings)) {
    if (!/^[a-zA-Z]\w*$/.test(field) || field in cfg) throw new Error(`无效的配置字段 ${field}`)
    const entry = setting.dlcSetting(item)
    if (setting.parseDlcValue(entry, item.def) === undefined) throw new Error(`无效的默认值 ${field}`)
    cfg[field] = entry
  }
  const keys = new Set(Object.entries(setting.getCfgSchemaMap()).filter(([, item]) => item.fileName !== file).map(([key]) => key.toLowerCase()))
  for (const item of Object.values(cfg)) {
    const key = checkName(item.key).toLowerCase()
    if (keys.has(key)) throw new Error(`重复的设置名 ${item.key}`)
    keys.add(key)
  }
  return cfg
}

// 前面的参数可以用引号包含空格，最后一项接收余下的整段文字，保留英文游戏名。
function splitArgs (text, count) {
  const values = []
  if (!count) return values
  const token = /("[^"]*"|'[^']*'|“[^”]*”)(?=\s|$)|\S+/g
  for (const match of text.matchAll(token)) {
    if (values.length === count - 1 && match.index + match[0].length < text.length) {
      values.push(text.slice(match.index))
      break
    }
    values.push(match[1] ? match[1].slice(1, -1) : match[0])
  }
  return values
}

function argumentTitle (name, args) {
  const positional = Array.isArray(args)
  const labels = positional ? args : [args]
  for (const label of labels) {
    if (typeof label !== 'string' || (positional && !label.trim())) {
      throw new Error(`指令 ${name} 的 args 必须为字符串或由非空字符串组成的数组`)
    }
  }
  return labels.map(label => label.trim()).join(' ')
}

function makePattern (command, cfg, patterns, argTitle) {
  const { name, aliases = [] } = command
  if (!Array.isArray(aliases)) throw new Error(`指令 ${name} 的 aliases 必须为数组`)
  const names = [name, ...aliases].map(checkName)
  if (new Set(names.map(key => key.toLowerCase())).size !== names.length) {
    throw new Error(`指令 ${name} 的名称或别名重复`)
  }
  // steamPrefix 控制是否带 steam，requireHashTag 对主指令和别名统一生效。
  const requireHash = Config.other.requireHashTag
  const prefixes = []
  if (cfg.steamPrefix !== true) prefixes.push('#')
  if (cfg.steamPrefix !== false) prefixes.push('#steam')
  const triggers = requireHash ? prefixes : [...prefixes, ...prefixes.map(p => p.slice(1))]
  for (const key of names) {
    if (/^steam/i.test(key)) throw new Error(`指令名称请省略 steam 前缀：${key}`)
    for (const prefix of triggers) {
      if (patterns.some(reg => reg.test(prefix + key))) throw new Error(`指令冲突 ${prefix}${key}`)
    }
  }
  const hash = requireHash ? '#' : '#?'
  const prefix = prefixes.map(p => p === '#' ? hash : hash + 'steam\\s*').join('|')
  const suffix = argTitle ? '(?:\\s+(.+))?' : ''
  const reg = new RegExp(`^(?:${prefix})(?:${names.map(_.escapeRegExp).join('|')})${suffix}\\s*$`, 'i')
  return { reg, title: prefixes[0] + name + (argTitle ? ' ' + argTitle : '') }
}

function checkCfg (cfg) {
  if (!_.isPlainObject(cfg)) throw new Error('cfg 必须为对象')
  if (cfg.permission !== undefined && !['all', 'master', 'owner', 'admin'].includes(cfg.permission)) {
    throw new Error('无效的 cfg.permission ' + cfg.permission)
  }
  if (cfg.require !== undefined && (typeof cfg.require !== 'string' || !/^[\w-]+$/.test(cfg.require))) {
    throw new Error('无效的 cfg.require ' + cfg.require)
  }
  if (cfg.priority !== undefined && !Number.isFinite(cfg.priority)) throw new Error('cfg.priority 必须为有限数字')
  if (cfg.intercept !== undefined && typeof cfg.intercept !== 'boolean') throw new Error('cfg.intercept 必须为布尔值')
  if (cfg.steamPrefix !== undefined && typeof cfg.steamPrefix !== 'boolean') throw new Error('cfg.steamPrefix 必须为布尔值')
}

export function normalize (mod, file) {
  const dlc = { ...mod, ...mod.default }
  const native = dlc.app ?? (typeof mod.default === 'function' ? mod.default : undefined)
  if (!native) return dlc
  const info = native.definition
  if (!(info instanceof App)) throw new Error('app 必须由 new App(...).create() 生成')
  if (dlc.commands !== undefined) throw new Error('app 和 commands 只能声明一种')
  // 旧应用的名称可能已被内置设置占用，例如「推送」。
  const existing = setting.getCfgSchemaMap()[info.name]
  const name = dlc.name ?? (existing && existing.fileName !== file ? 'DLC' + info.name : info.name)
  return {
    ...dlc,
    name,
    nativeId: info.id,
    event: info.event,
    dsc: info.dsc,
    cfg: { priority: info.priority, ...info.cfg, ...dlc.cfg },
    commands: info.apps.map(rule => ({ ...rule, run: rule.fnc }))
  }
}

function makeRule (command, patterns, defaults, runtime) {
  const { name, run, args = '' } = command
  checkName(name)
  if (typeof run !== 'function') throw new Error('指令 ' + name + ' 的 run 无效')
  const argTitle = argumentTitle(name, args)
  checkCfg(command.cfg ?? {})
  const { priority, ...cfg } = { ...defaults, ..._.omitBy(command.cfg, _.isUndefined) }
  if (command.locked) cfg.intercept = false
  let reg, title
  if (command.reg !== undefined) {
    if (!(command.reg instanceof RegExp)) throw new Error('指令 ' + name + ' 的 reg 必须为正则表达式')
    if (command.aliases !== undefined) throw new Error('自定义正则请在 reg 中声明别名')
    // 框架先 test，再由指令 exec 获取捕获组，不能共用有状态的 lastIndex。
    reg = new RegExp(command.reg.source, command.reg.flags.replace(/[gy]/g, ''))
    if (patterns.some(pattern => String(pattern) === String(reg))) throw new Error('重复的指令正则 ' + reg)
    title = name
  } else {
    const pattern = makePattern(command, cfg, patterns, argTitle)
    reg = pattern.reg
    title = pattern.title
  }
  patterns.push(reg)
  const enabled = cfg.enabled
  if (enabled !== undefined && typeof enabled !== 'function') throw new Error('cfg.enabled 必须为函数')
  return {
    priority,
    reg,
    route: {
      path: 'command.dlc.' + runtime.id + '.' + name.replace(/[%.*]/g, ch => '%' + ch.charCodeAt(0).toString(16).toUpperCase()),
      signal: () => runtime.controller?.signal
    },
    title: command.title ?? title,
    desc: command.desc || '',
    cfg: { ...cfg, enabled: () => runtime.enabled() && (!enabled || enabled()) },
    fnc: async (e, options) => {
      if (!runtime.enabled()) return false
      const match = reg.exec(e.msg)
      if (!match) return false
      const rawArgs = match[1]?.trim() || ''
      const ctx = runtime.context()
      // 绑定本次启用的信号，即使中途停用又启用，也不再发送上一次的结果。
      try {
        const result = await runtime.measure('指令 ' + name, () => run(e, {
          ...ctx, ...options, match, rawArgs,
          args: Array.isArray(args) ? splitArgs(rawArgs, args.length) : rawArgs
        }))
        return ctx.signal.aborted || !runtime.enabled() ? true : result
      } catch (error) {
        if (ctx.signal.aborted || !runtime.enabled()) return true
        throw error
      }
    }
  }
}

export function createCommands (dlc, file, apps, runtime) {
  const { name, commands = [], cfg = {} } = dlc
  const patterns = Object.entries(apps).filter(([key]) => key !== file && !key.startsWith(file + ':'))
    .flatMap(([, app]) => app.commandPatterns || [])
  const nativeHelp = dlc.nativeId && help.helpList.some(group => group.list.some(item => item.app === dlc.nativeId))
  const list = []
  const groups = new Map()
  const names = new Set()
  // Yunzai 按应用排序，相同优先级的指令共用一个类。
  for (const [index, command] of commands.entries()) {
    const rule = makeRule(command, patterns, cfg, runtime)
    if (names.has(command.name)) throw new Error('重复的指令名称 ' + command.name)
    names.add(command.name)
    const key = command.fnc ? command.name : file + '_' + index
    if (['init', 'addCleanup', 'rule', 'name', 'priority', 'event', 'dsc'].includes(key)) throw new Error('保留的方法名 ' + key)
    const priority = rule.priority ?? (Number(Config.other.priority) || 5)
    if (!groups.has(priority)) groups.set(priority, {})
    groups.get(priority)[key] = rule
    if (rule.title && (!nativeHelp || command.title)) {
      const summary = command.summary
      if (summary !== undefined && (!_.isPlainObject(summary) || !Number.isSafeInteger(summary.count) ||
        summary.count < 1 || summary.count > commands.length || typeof summary.title !== 'string' ||
        typeof summary.desc !== 'string')) throw new Error('帮助摘要无效 ' + command.name)
      list.push({ title: rule.title, desc: rule.desc, permission: rule.cfg.permission, require: rule.cfg.require, accessToken: rule.cfg.accessToken, summary })
    }
  }
  if (!groups.size) groups.set(cfg.priority, {})
  const classes = {}
  for (const [priority, rules] of groups) {
    const key = classes[file] ? file + ':' + priority : file
    const app = new App({ id: file, name, priority, dsc: dlc.dsc, event: dlc.event }, rules).create()
    app.nativeId = dlc.nativeId
    app.enabled = runtime.enabled
    classes[key] = app
  }
  return { classes, list }
}
