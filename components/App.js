import lodash from 'lodash'
import Version from './Version.js'
import { redact } from './redact.js'
import { plugin, logger } from '#lib'
import Config from './Config.js'
import { commandOptions } from './commandOptions.js'
import { withSteamSession } from './steamAuth.js'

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

  static reply (e, msg, options = { recallMsg: 0, quote: false, at: true }) {
    const onError = error => {
      // 扫码图片发送失败时，仅通知调用方终止等待，不记录包含消息内容的适配器错误。
      if (options.sensitive) throw new Error('私密消息发送失败')
      logger.error('Steam 回复消息失败', error)
    }
    if (Version.BotName === 'Karin') {
      return e.reply(msg, { recallMsg: options.recallMsg, at: options.at, reply: options.quote }).catch(onError)
    } else {
      return e.reply(msg, options.quote, { at: options.at }).then(res => {
        if (options.sensitive && res === false) throw new Error('私密消息发送失败')
        if (options.recallMsg && res?.message_id) {
          const recall = setTimeout(() => {
            if (e.group?.recallMsg) {
              e.group.recallMsg(res.message_id)?.catch?.(error => logger.warn('Steam 撤回消息失败', error))
            } else if (e.friend?.recallMsg) {
              e.friend.recallMsg(res.message_id)?.catch?.(error => logger.warn('Steam 撤回消息失败', error))
            }
          }, options.recallMsg * 1000)
          recall.unref?.()
        }
      }).catch(onError)
    }
  }

  rule (name, reg, fnc, cfg = {}, title, desc) {
    if (!name) return false
    if (lodash.isPlainObject(name)) {
      lodash.forEach(name, (p, k) => {
        this.rule(k, p.reg, p.fnc, p.cfg, p.title, p.desc)
      })
    } else {
      this.apps.push({ name, reg, fnc, cfg, title, desc })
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
      rule.push({ ...lodash.omit(cfg, 'permission'), reg, fnc: name })
      cls.prototype[name] = e => this.dispatch(e, command)
    }
    return cls
  }

  async dispatch (e, { name, fnc, cfg }) {
    if (cfg.enabled && !cfg.enabled()) return false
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
      if (!args.options) {
        await App.reply(e, args.message, args.reply)
        return true
      }
      options = args.options
      result = await withSteamSession(options.authSignal, () => fnc(e, options))
      if (options.authSignal?.aborted) return true
    } catch (error) {
      if (options?.authSignal?.aborted) return true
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
