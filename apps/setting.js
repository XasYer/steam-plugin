import { App, Config, Render } from '#components'
import { setting, utils } from '#models'
import { redis } from '#lib'

const appInfo = {
  id: 'setting',
  name: '设置'
}

const rule = {
  setting: {
    reg: App.getReg('设置\\s*(.*)'),
    fnc: async e => {
      if (!e.isMaster) {
        return '只有主人才可以设置哦~'
      }
      const regRet = rule.setting.reg.exec(e.msg)
      const cfgSchemaMap = setting.getCfgSchemaMap()
      if (!regRet) {
        return true
      }

      // 扩展晚于内置指令注册。按最长名称匹配，设置名按字面量处理。
      const text = regRet[1].trim()
      const keys = Object.keys(cfgSchemaMap).sort((a, b) => b.length - a.length)
      const key = keys.find(k => text.toLowerCase().startsWith(k.toLowerCase()))
      if (key) {
        // 设置模式
        let val = text.slice(key.length).replace(/^[\s+]+/, '')

        // 避免旧版子项被当作游玩推送总开关。
        if (key === '推送' && /^模式/.test(val.trim())) {
          return '推送已统一为图片，使用 #steam设置图片1 选择 Puppeteer，#steam设置图片2 选择 Canvas'
        }

        if (key === 'apiKey') {
          e.msg = e.msg.replace('设置', '添加')
          return false
        }

        if (key == '全部') {
          val = !/关闭/.test(val)
          for (const i of keys) {
            if (setting.cfgSchema[cfgSchemaMap[i].fileName].dlc) continue
            if (typeof cfgSchemaMap[i].def == 'boolean') {
              if (cfgSchemaMap[i].key == '全部') {
                await redis.set('steam-plugin:set-all', val ? 1 : 0)
              } else {
                Config.modify(cfgSchemaMap[i].fileName, cfgSchemaMap[i].cfgKey, val)
              }
            }
          }
        } else {
          const cfgSchema = cfgSchemaMap[key]
          const dlc = setting.cfgSchema[cfgSchema.fileName].dlc
          if (dlc || cfgSchema.type !== 'array') {
            if (dlc) {
              if (cfgSchema.sensitive) return '敏感项请在本地 YAML 或锅巴面板中设置'
              val = setting.parseDlcValue(cfgSchema, val)
              if (val === undefined) return `请检查「${key}」的设置值，${cfgSchema.desc || cfgSchema.type}`
            } else if (cfgSchema.input) {
              val = cfgSchema.input(val)
            } else if (cfgSchema.type === 'number') {
              val = val * 1 || cfgSchema.def
            } else if (cfgSchema.type === 'boolean') {
              val = !/关闭/.test(val)
            } else if (cfgSchema.type === 'string') {
              val = val.trim() || cfgSchema.def
            }
            const error = await Config.modify(cfgSchema.fileName, cfgSchema.cfgKey, val)
            if (error instanceof Error) return '设置失败，' + error.message
          }
        }
      }

      const schema = setting.cfgSchema
      const groups = Config.getConfigGroups()
      groups.setAll = { setAll: (await redis.get('steam-plugin:set-all')) == 1 }

      return await Render.render('setting/index', {
        schema,
        groups
      }, { e, scale: 1.4 })
    }
  },
  push: {
    reg: App.getReg('(添加|删除)?(?:推送((?:bot)?[黑白])名单|apikey)(列表)?[\\s+]*(.*)'),
    fnc: async e => {
      if (!e.isMaster) {
        return '只有主人才可以设置哦~'
      }
      const regRet = rule.push.reg.exec(e.msg)
      if (/推送/.test(e.msg)) {
        const isBot = /bot/i.test(e.msg)
        const target = regRet[2].includes('黑')
          ? isBot ? 'blackBotList' : 'blackGroupList'
          : isBot ? 'whiteBotList' : 'whiteGroupList'
        const data = Config.push[target]
        if (regRet[3] || !regRet[1]) {
          if (data.length >= 15) return utils.bot.replySmart(e, [regRet[2] + '名单列表', ...data.map(String)], { forceForward: true })
          return `${regRet[2]}名单列表:\n${data.join('\n') || '空'}`
        }
        const type = regRet[1] === '添加' ? 'add' : 'del'
        const id = regRet[4]?.trim() || (isBot ? String(e.self_id) : String(e.group_id))
        if (!id) {
          return '请输入群号或在指定群中使用~'
        }
        if (type === 'add') {
          if (data.some(i => i == id)) {
            return `${id}已经在${regRet[2]}名单中了~`
          } else {
            data.push(id)
            Config.modify('push', target, data)
            return `已将${id}添加到${regRet[2]}名单了~现在的${regRet[2]}名单是:\n${data.join('\n') || '空'}`
          }
        } else {
          const index = data.findIndex(i => i == id)
          if (index === -1) {
            return `${id}不在${regRet[2]}名单中~`
          } else {
            data.splice(index, 1)
            Config.modify('push', target, data)
            return `已将${id}移出${regRet[2]}名单了~现在的${regRet[2]}名单是:\n${data.join('\n') || '空'}`
          }
        }
      } else {
        const data = [...Config.steam.apiKey]
        const inGroup = e.group_id || e.isGroup
        if (regRet[3] || !regRet[1]) {
          if (inGroup) {
            return '请私聊查看apikey列表~'
          } else {
            return `apiKey列表:\n${data.join('\n') || '空'}`
          }
        }
        const type = regRet[1] === '添加' ? 'add' : 'del'
        const id = regRet[4]?.trim()
        if (!id) {
          return '请输入apiKey~'
        }
        if (type === 'add') {
          if (data.some(i => i == id)) {
            return '该 apiKey 已经在列表中了~'
          } else {
            data.push(id)
            Config.modify('steam', 'apiKey', data)
            if (inGroup) return `已添加 apiKey，当前共 ${data.length} 个`
            return `已将${id}添加到apikey列表了~现在的apikey列表是:\n${data.join('\n') || '空'}`
          }
        } else {
          const index = data.findIndex(i => i == id)
          if (index === -1) {
            return '该 apiKey 不在列表中~'
          } else {
            data.splice(index, 1)
            Config.modify('steam', 'apiKey', data)
            if (inGroup) return `已移出 apiKey，当前剩余 ${data.length} 个`
            return `已将${id}移出apikey列表了~现在的apikey列表是:\n${data.join('\n') || '空'}`
          }
        }
      }
    }
  }
}

export const app = new App(appInfo, rule).create()
