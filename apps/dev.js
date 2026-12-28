import { App, Config } from '#components'
import { api, db, utils } from '#models'
import { segment } from '#lib'
import { redact } from '../components/redact.js'

const appInfo = {
  id: 'dev',
  name: '接口测试'
}

const rule = {
  dev: {
    reg: App.getReg('dev\\s*(.*)'),
    cfg: {
      permission: 'master',
      tips: true
    },
    fnc: async e => {
      const keys = Object.keys(api)
      const text = rule.dev.reg.exec(e.msg)[1].trim()
      if (!text) {
        const methods = keys.map((interfaceName, interfaceIndex) => {
          return Object.keys(api[interfaceName]).map((methodName, methodIndex) => {
            return `${interfaceIndex}.${methodIndex} ${interfaceName}.${methodName}(${getParams(api[interfaceName][methodName]).join(', ')})`
          }).join('\n\n')
        })
        const msg = [
          '使用方法: ',
          '#steamdev 接口名.方法名 参数1 参数2...',
          '带s的参数为数组',
          '参数可使用{steamid}和{accesstoken}占位符，表示当前绑定的SteamID和AccessToken',
          '接口名和方法名可使用数字索引，例如: 0.0 1.1 2.2',
          '可使用的接口名和方法名如下:',
          '部分api未经测试，可能存在bug',
          ...methods
        ]
        await utils.bot.makeForwardMsg(e, msg)
        return true
      }
      const [cmd, ...args] = split(text)
      if (!cmd || !cmd.includes('.')) {
        return '格式错误，请使用 #steamdev 接口名.方法名 参数...'
      }
      const [interfaceKey, methodKey] = cmd.split('.')
      const interfaceName = Object.hasOwn(keys, interfaceKey) ? keys[interfaceKey] : interfaceKey
      if (!Object.hasOwn(api, interfaceName)) {
        return `未知接口: ${interfaceName}`
      }
      const methods = Object.keys(api[interfaceName])
      const methodName = Object.hasOwn(methods, methodKey) ? methods[methodKey] : methodKey
      if (!Object.hasOwn(api[interfaceName], methodName) || typeof api[interfaceName][methodName] !== 'function') {
        return `未知方法: ${interfaceName}.${methodName}`
      }
      const method = api[interfaceName][methodName]
      const methodParams = getParams(method)
      const uid = utils.bot.getAtUid(e.at, e.user_id)
      const steamId = await db.user.getBind(uid)
      if (!steamId) {
        await e.reply([segment.at(uid), '\n', Config.tips.noSteamIdTips])
        return true
      }
      const hasAccessToken = /{access_?token}/i.test(e.msg)
      if (hasAccessToken && uid != e.user_id) {
        return '只能操作自己的accessToken'
      }
      const token = hasAccessToken && await utils.steam.getAccessToken(uid, steamId)
      if (hasAccessToken && !token.success) {
        return '没有绑定accessToken'
      }
      const replaceParams = (text) => {
        if (Array.isArray(text)) {
          return text.map(replaceParams)
        } else {
          return text.replace(/{steamid}/ig, steamId).replace(/{access_?token}/ig, token.accessToken)
        }
      }
      const params = args.map(replaceParams)
      const start = Date.now()
      const result = await method(...params)
      const end = Date.now()
      const time = end - start
      const msg = [
        `接口: ${interfaceName}.${methodName}(${methodParams.join(', ')})`,
        `参数: ${params.map(i => i.length > 17 ? i.replace(/^(.{5})(.*)(.{5})$/, '$1...$3') : i).join(' ')}`,
        `耗时: ${time}ms`,
        '结果: ',
        redact(JSON.stringify(result, null, 2) ?? 'undefined', Config.steam, [token?.accessToken, token?.cookie])
      ]
      await utils.bot.makeForwardMsg(e, msg)
      return true
    }
  },
  dbDev: {
    reg: App.getReg('(?:db|sql|database)dev\\s*(.*)'),
    cfg: {
      permission: 'master',
      tips: true
    },
    fnc: async e => {
      const sql = rule.dbDev.reg.exec(e.msg)[1]
      if (!sql) {
        return '使用方法: #dbdev + sql语句'
      }
      try {
        const res = await db.base.sequelize.query(sql)
        await utils.bot.makeForwardMsg(e, [
          '执行SQL: ' + sql,
          '结果: ',
          JSON.stringify(res, null, 2)
        ])
      } catch (error) {
        return '执行失败: ' + redact(error, Config.steam)
      }
    }
  }
}

function getParams (fn) {
  const fnStr = fn.toString().split('\n')[0]
  const params = fnStr.match(/\((.*)\)/)?.[1] || ''
  return params.split(',').map(param => param.trim()).filter(Boolean)
}

function split (text) {
  const reg = /\[.*?\]|\S+/g
  const matches = text.match(reg) || []

  return matches.map(match => {
    if (match.startsWith('[') && match.endsWith(']')) {
      return match.slice(1, -1).split(' ')
    }
    return match
  })
}

export const app = new App(appInfo, rule).create()
