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
    if (Version.BotName === 'Karin') {
      return e.reply(msg, { recallMsg: options.recallMsg, at: options.at, reply: options.quote }).catch(() => {})
    } else {
      return e.reply(msg, options.quote, { at: options.at }).then(res => {
        if (options.recallMsg) {
          setTimeout(() => {
            if (e.group?.recallMsg) {
              e.group.recallMsg(res.message_id)?.catch?.(() => {})
            } else if (e.friend?.recallMsg) {
              e.friend.recallMsg(res.message_id)?.catch?.(() => {})
            }
          }, options.recallMsg * 1000)
        }
      }).catch(() => {})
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
    for (const { name, reg, fnc, cfg } of this.apps) {
      // 框架会在分发前处理 permission，改由下方在检查 DLC 开关后判断。
      const { permission, ...options } = cfg
      rule.push({ ...options, reg, fnc: name })
      cls.prototype[name] = async (e) => {
        if (cfg.enabled && !cfg.enabled()) return false
        if (!App.hasPermission(e, permission)) {
          const role = { master: '机器人主人', owner: '群主', admin: '群管理员' }[permission]
          await App.reply(e, '暂无权限，需要' + role + '权限')
          return true
        }
        if (cfg.apiKey !== false && !Config.steam.apiKey.length && !/帮助|设置|添加|删除/.test(e.msg)) {
          await App.reply(e, '没有配置apiKey不能调用Steam Web API哦\n先到https://steamcommunity.com/dev/apikey 申请一下apiKey\n然后使用 #steam添加apiKey + 申请到的apiKey\n之后再使用吧', { at: false })
          return true
        }
        const key = `${this.id}:${name}:${e.user_id}`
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
          let message = error.message
          const keyMap = [
            { key: 'apiProxy', title: 'api反代' },
            { key: 'storeProxy', title: 'store反代' },
            { key: 'commonProxy', title: '通用反代' },
            { key: 'communityProxy', title: '社区反代' }
          ]
          for (const i of keyMap) {
            const url = Config.steam[i.key]
            if (url && error.message) {
              try {
                const { host } = new URL(url)
                message = message.replace(host, `${i.title}地址`)
              } catch (error) { /* ignore */ }
            }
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
