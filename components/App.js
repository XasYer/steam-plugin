import lodash from 'lodash'
import Version from './Version.js'
import { plugin, logger } from '#lib'
import Config from './Config.js'
import { db, utils } from '#models'

const throttle = {}

function clearThrottle (key) {
  if (throttle[key]) {
    clearTimeout(throttle[key])
    delete throttle[key]
  }
}

export default class App {
  constructor ({
    id,
    name,
    dsc,
    event = 'message',
    priority = Number(Config.other.priority) || 5
  }, rule) {
    this.id = id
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

  static reply (e, msg, options = { recallMsg: 0, quote: false, at: true }) {
    if (Version.BotName === 'Karin') {
      return e.reply(msg, { recallMsg: options.recallMsg, at: options.at, reply: options.quote }).catch(error => logger.error('Steam 回复消息失败', error.status || error.code || error.message))
    } else {
      return e.reply(msg, options.quote, { at: options.at }).then(res => {
        if (options.recallMsg) {
          setTimeout(() => {
            if (e.group?.recallMsg) {
              e.group.recallMsg(res.message_id)?.catch?.(error => logger.warn('Steam 撤回消息失败', error.status || error.code || error.message))
            } else if (e.friend?.recallMsg) {
              e.friend.recallMsg(res.message_id)?.catch?.(error => logger.warn('Steam 撤回消息失败', error.status || error.code || error.message))
            }
          }, options.recallMsg * 1000)
        }
      }).catch(error => logger.error('Steam 回复消息失败', error.status || error.code || error.message))
    }
  }

  rule (name, reg, fnc, cfg = {
    // 是否仅私聊触发
    private: false,
    // 是否发送触发提示
    tips: false,
    // 本地指令可以显式关闭 Steam API Key 检查
    apiKey: true,
    // 是否需要appid
    appid: false,
    // 是否需要steamId
    steamId: false,
    // 是否需要accessToken
    accessToken: false
  }) {
    if (!name) return false
    if (lodash.isPlainObject(name)) {
      lodash.forEach(name, (p, k) => {
        this.rule(k, p.reg, p.fnc, p.cfg)
      })
    } else {
      this.apps.push({ name, reg, fnc, cfg })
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

    for (const { name, reg, fnc, cfg } of this.apps) {
      rule.push({
        reg,
        fnc: name,
        ...cfg
      })
      cls.prototype[name] = async (e) => {
        if (cfg.apiKey !== false && !Config.steam.apiKey.length && !/帮助|设置|添加|删除/.test(e.msg)) {
          await App.reply(e, [
            '还没有配置 Steam Web API Key，暂时无法调用 Steam 接口哦~',
            '1. 前往 https://steamcommunity.com/dev/apikey 申请 Key',
            '2. 建议私聊 Bot 发送：#steam添加apiKey 你的Key（支持添加多个 Key 自动负载均衡）',
            '注：#steam喜加一、#steam史低、#steam新手引导 无需 API Key 即可直接使用'
          ].join('\n'), { at: false })
          return true
        }
        const key = `${name}:${e.user_id}`
        if (throttle[key]) {
          await App.reply(e, Config.tips.repeatTips, { recallMsg: 5, at: true })
          return true
        } else {
          throttle[key] = setTimeout(() => {
            delete throttle[key]
          }, 1000 * 60)
        }
        if (cfg.private && e.group_id) {
          await App.reply(e, Config.tips.groupUseTips)
          clearThrottle(key)
          return true
        }
        if (cfg.group && !e.group_id) {
          await App.reply(e, Config.tips.privateUseTips)
          clearThrottle(key)
          return true
        }
        if (cfg.tips) {
          App.reply(e, Config.tips.loadingTips, { recallMsg: 5, at: true })
        }
        const nums = e.msg.match(/\d+/g) || []
        const options = {
          uid: e.user_id,
          nums: lodash.cloneDeep(nums),
        }
        // 需要appid
        if (cfg.appid) {
          if (!nums.length) {
            await App.reply(e, Config.tips.noAppidTips)
            clearThrottle(key)
            return true
          } else {
            options.appid = nums.shift()
          }
        }
        // 需要steamId
        if (cfg.steamId) {
          options.uid = utils.bot.getAtUid(e.at, e.user_id)
          options.userSteamIdList = await db.user.getAllByUserId(options.uid)
          options.bindSteamId = options.userSteamIdList.find(i => i.isBind)?.steamId
          // 先看看有没有在指令中附带steamId
          if (nums.length) {
            // 最后一个
            const steamId = nums.pop()
            if (options.userSteamIdList[steamId - 1]) {
              options.steamId = options.userSteamIdList[steamId - 1].steamId
            } else {
              options.steamId = steamId
              options.textSteamId = steamId
              options.uid = e.user_id
            }
          } else {
            if (!options.bindSteamId) {
              await App.reply(e, Config.tips.noSteamIdTips, { at: options.uid })
              clearThrottle(key)
              return true
            }
            options.steamId = options.bindSteamId
          }
          options.steamId = utils.steam.getSteamId(options.steamId)
          options.userSteamIdList = options.userSteamIdList.map(i => i.steamId)
        }
        // 需要accessToken
        if (cfg.accessToken) {
          const token = await utils.steam.getAccessToken(e.user_id)
          if (!token.success) {
            await App.reply(e, token.message)
            clearThrottle(key)
            return true
          }
          options.accessToken = token.accessToken
          options.cookie = token.cookie
          options.steamId = token.steamId
        }
        let res
        try {
          res = fnc(e, options)
          if (res instanceof Promise) {
            res = await res
          }
        } catch (error) {
          if (error.isAxiosError) {
            logger.error(error.message)
          } else {
            logger.error(error)
          }
          let message = String(error.message || '')
          const keyMap = [
            { key: 'proxy', title: '代理' },
            { key: 'apiProxy', title: 'api反代' },
            { key: 'storeProxy', title: 'store反代' },
            { key: 'commonProxy', title: '通用反代' },
            { key: 'communityProxy', title: '社区反代' }
          ]
          for (const i of keyMap) {
            for (const url of utils.request.parseProxyList(Config.steam[i.key])) {
              if (!message) break
              message = message.replaceAll(url, `${i.title}地址`)
              try {
                const parsed = new URL(url)
                if (parsed.username) message = message.replaceAll(parsed.username, '***')
                if (parsed.password) message = message.replaceAll(parsed.password, '***')
                if (parsed.host) message = message.replaceAll(parsed.host, `${i.title}地址`)
              } catch { /* ignore */ }
            }
          }
          const secrets = [...(Config.steam.apiKey || []), Config.other.itadApiKey].filter(Boolean)
          for (const secret of secrets) {
            if (message) message = message.replaceAll(String(secret), '***')
          }
          App.reply(e, `出错辣! ${message}`, { quote: true })
          res = true
        }
        clearThrottle(key)
        if (typeof res == 'boolean') {
          return res
        } else if (res) {
          await App.reply(e, res, { at: res.type !== 'image' })
        }
        return true
      }
    }
    return cls
  }
}
