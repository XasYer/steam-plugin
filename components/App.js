import lodash from 'lodash'
import Version from './Version.js'
import { redact } from './redact.js'
import { plugin, logger } from '#lib'
import Config from './Config.js'
import { commandOptions } from './commandOptions.js'
import { withRequestSignal } from './services/requestContext.js'
import { dispatchCommand } from './services/registry.js'

const running = new Map()

// 同一用户重复调用同一指令时最多等待一分钟。超时的旧任务不得解除新任务的占用。
function acquireCommand (key) {
  if (running.has(key)) return
  const timer = setTimeout(() => running.delete(key), 60000).unref()
  running.set(key, timer)
  return () => {
    clearTimeout(timer)
    if (running.get(key) === timer) running.delete(key)
  }
}

export default class App {
  constructor ({
    id,
    name,
    dsc,
    cfg = {},
    event = 'message',
    priority = Number(Config.other.priority) || 5
  }, rule) {
    this.id = id
    this.cfg = cfg
    this.name = name
    this.dsc = dsc || name
    this.event = event
    this.priority = priority
    this.apps = []
    this.rule(rule)
  }

  static getReg (text = '') {
    return new RegExp(`^#${Config.other.requireHashTag ? '' : '?'}steam\\s*${text}$`, 'i')
  }

  static hasPermission (e, permission = 'all') {
    if (permission === 'all' || e.isMaster) return true
    if (permission === 'master' || !(e.group_id || e.isGroup)) return false
    const role = e.member?.role || e.sender?.role
    const owner = e.member?.is_owner === true || role === 'owner'
    const admin = e.member?.is_admin === true || role === 'admin'
    return permission === 'owner' ? owner : permission === 'admin' && (owner || admin)
  }

  static async reply (e, msg, options = { recallMsg: 0, quote: false, at: true }) {
    let res
    try {
      res = await e.reply(msg, options.quote, { at: options.at })
    } catch (error) {
      // 私密消息发送失败时不记录可能包含消息内容的适配器错误。
      if (options.sensitive) throw new Error('私密消息发送失败')
      logger.error('Steam 回复消息失败', error)
      return
    }
    if (options.sensitive && res === false) throw new Error('私密消息发送失败')
    if (!options.recallMsg || !res?.message_id) return
    const recall = setTimeout(async () => {
      const target = e.group?.recallMsg ? e.group : e.friend
      try {
        await target?.recallMsg?.(res.message_id)
      } catch (error) {
        logger.warn('Steam 撤回消息失败', error)
      }
    }, options.recallMsg * 1000)
    recall.unref?.()
  }

  rule (name, reg, fnc, cfg = {}, title, desc, route) {
    if (!name) return false
    if (lodash.isPlainObject(name)) {
      lodash.forEach(name, (p, k) => {
        this.rule(k, p.reg, p.fnc, p.cfg, p.title, p.desc, p.route)
      })
    } else {
      // 模块主指令直接用模块名，子指令才追加动作。DLC 路径由声明名生成。
      const path = route?.path ?? ('command.' + this.id + (name === this.id ? '' : '.' + name))
      const locked = this.cfg.intercept === false || cfg.intercept === false || !!cfg.accessToken
      this.apps.push({ name, reg, fnc, cfg, title, desc, path, locked, signal: route?.signal })
    }
  }

  create () {
    const { name, dsc, event, priority } = this
    const rule = []
    const cls = class extends plugin {
      constructor () {
        super({
          name: `[${Version.pluginName}]` + name,
          dsc: dsc || name,
          event,
          priority,
          rule
        })
      }
    }

    // 注册扩展时检查已有指令，无需提前实例化框架的 plugin。
    cls.definition = this
    cls.commandPatterns = this.apps.map(item => item.reg)
    for (const command of this.apps) {
      const { name, reg, cfg } = command
      // 框架会在分发前处理 permission，需留到检查 DLC 开关后再判断。
      rule.push({ ...lodash.omit(cfg, ['permission', 'require', 'intercept']), reg, fnc: name })
      cls.prototype[name] = e => this.dispatch(e, command)
    }
    return cls
  }

  async dispatch (e, { name, fnc, cfg, path, locked, signal }) {
    if (cfg.enabled && !cfg.enabled()) return false
    const generation = signal?.()
    if (!App.hasPermission(e, cfg.permission)) {
      const role = { master: '机器人主人', owner: '群主', admin: '群管理员' }[cfg.permission]
      await App.reply(e, '暂无权限，需要' + role + '权限')
      return true
    }
    if (cfg.apiKey !== false && !Config.steam.apiKey.length && !/帮助|设置|添加|删除/.test(e.msg)) {
      await App.reply(e, '没有配置apiKey不能调用Steam Web API哦\n先到https://steamcommunity.com/dev/apikey 申请一下apiKey\n然后使用 #steam添加apiKey + 申请到的apiKey\n之后再使用吧', { at: false })
      return true
    }

    const release = acquireCommand(`${this.id}:${name}:${e.user_id}`)
    if (!release) {
      await App.reply(e, Config.tips.repeatTips, { recallMsg: 5, at: true })
      return true
    }

    let options, result
    try {
      if (cfg.private && e.group_id) {
        await App.reply(e, Config.tips.groupUseTips)
        return true
      }
      if (cfg.group && !e.group_id) {
        await App.reply(e, Config.tips.privateUseTips)
        return true
      }
      if (cfg.tips) App.reply(e, Config.tips.loadingTips, { recallMsg: 5, at: true })
      const args = await commandOptions(e, cfg)
      if (generation?.aborted) return true
      if (!args.options) {
        await App.reply(e, args.message, args.reply)
        return true
      }
      options = args.options
      const run = (event, params) => {
        if (generation?.aborted) return true
        if (event !== e) throw new Error('不能更换已校验的指令事件')
        return fnc(e, params)
      }
      const signals = [generation, options.authSignal].filter(Boolean)
      const request = signals.length > 1 ? AbortSignal.any(signals) : signals[0]
      result = await withRequestSignal(request, () => dispatchCommand(path, run, [e, options], locked))
      if (generation?.aborted || options.authSignal?.aborted) return true
    } catch (error) {
      if (generation?.aborted || options?.authSignal?.aborted || error?.code === 'DLC_STOPPED') return true
      const message = redact(error, Config.steam, [options?.accessToken, options?.cookie])
      logger.error(message)
      await App.reply(e, `出错辣! ${message}`, { quote: true })
      return true
    } finally {
      release()
    }

    if (typeof result === 'boolean') return result
    if (result) await App.reply(e, result, { at: result.type !== 'image' })
    return true
  }
}
