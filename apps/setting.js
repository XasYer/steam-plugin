import { App, Config, Render } from '#components'
import { setting } from '#models'

const appInfo = {
  id: 'setting',
  cfg: { intercept: false },
  name: '设置'
}

const listFields = {
  黑: 'blackGroupList', 白: 'whiteGroupList',
  bot黑: 'blackBotList', bot白: 'whiteBotList'
}

function inputValue (item, text) {
  if (item.input) return item.input(text)
  if (item.type === 'number') return Number(text) || item.def
  if (item.type === 'boolean') return !/关闭/.test(text)
  return text.trim() || item.def
}

async function updateSetting (item, text) {
  const { fileName, cfgKey } = item
  let value
  if (setting.cfgSchema[fileName].dlc) {
    if (item.sensitive) return '敏感项请在本地 YAML 或锅巴面板中设置'
    value = setting.parseDlcValue(item, text)
    if (value === undefined) return '请检查「' + item.key + '」的设置值，' + (item.desc || item.type)
  } else {
    // 内置名单单独通过添加、删除指令修改。
    if (item.type === 'array') return
    value = inputValue(item, text)
  }
  const error = await Config.modify(fileName, cfgKey, value)
  if (error instanceof Error) return '设置失败，' + error.message
}

async function settings (e) {
  if (!e.isMaster) return '只有主人才可以设置哦~'
  const match = rule.setting.reg.exec(e.msg)
  if (!match) return true

  // 动态注册的 DLC 也参与最长前缀匹配。设置名按字面量处理。
  const text = match[1].trim()
  const lower = text.toLowerCase()
  const schema = setting.getCfgSchemaMap()
  const keys = Object.keys(schema).sort((a, b) => b.length - a.length)
  // 批量修改和面板显示共用同一组内置开关，排除 DLC 和「全部」本身。
  const switches = keys.map(k => schema[k]).filter(({ fileName, def }) =>
    fileName !== 'setAll' && !setting.cfgSchema[fileName].dlc && typeof def === 'boolean')
  const key = keys.find(k => lower.startsWith(k.toLowerCase()))
  if (key) {
    const value = text.slice(key.length).replace(/^[\s+]+/, '')
    // 避免旧版子项被当作游玩推送总开关。
    if (key === '推送' && value.startsWith('模式')) {
      return '推送已统一为图片，使用 #steam设置图片1 选择 Puppeteer，#steam设置图片2 选择 Canvas'
    }
    if (key === '推送' && /^(?:api|接口)/i.test(value)) {
      return '推送默认使用 GetPlayerSummaries，已取消接口选择'
    }
    if (key === 'apiKey') {
      e.msg = e.msg.replace('设置', '添加')
      return false
    }
    if (key === '全部') {
      const enabled = !/关闭/.test(value)
      for (const { fileName, cfgKey } of switches) Config.modify(fileName, cfgKey, enabled)
    } else {
      const error = await updateSetting(schema[key], value)
      if (error) return error
    }
  }

  const groups = Config.getConfigGroups()
  groups.setAll = { setAll: switches.every(({ fileName, cfgKey }) => groups[fileName]?.[cfgKey] === true) }
  return Render.render('setting/index', { schema: setting.cfgSchema, groups, selected: key })
}

// 只在名单实际变化时写入新数组，不修改配置缓存中的原数组。
function changeList (file, field, list, value, add) {
  const index = list.findIndex(i => i == value)
  const present = index >= 0
  if (present === add) return
  const next = [...list]
  if (add) next.push(value)
  else next.splice(index, 1)
  Config.modify(file, field, next)
  return next
}

// 名单过长时只回复数量，查询和增删回执使用相同的显示规则。
function listReply (name, items, summary) {
  if (items.length >= 15) return summary ?? `${name}共 ${items.length} 项`
  return `${name}:\n${items.join('\n') || '空'}`
}

function pushList (e, list, action, text) {
  const field = listFields[list.toLowerCase()]
  const data = Config.push[field]
  const name = list + '名单'
  if (!action) return listReply(name + '列表', data)
  const id = text || String((/bot/i.test(list) ? e.self_id : e.group_id) ?? '')
  if (!id) return '请输入群号或在指定群中使用~'
  const add = action === '添加'
  const next = changeList('push', field, data, id, add)
  if (!next) return add ? `${id}已经在${name}中了~` : `${id}不在${name}中~`
  const verb = add ? '添加到' : '移出'
  const result = `已将${id}${verb}${name}`
  return listReply(`${result}了~现在的${name}是`, next, `${result}，当前共 ${next.length} 项`)
}

function apiKeys (e, action, key) {
  const data = Config.steam.apiKey
  const inGroup = e.group_id || e.isGroup
  if (!action) return inGroup ? '请私聊查看apikey列表~' : listReply('apiKey列表', data)
  if (!key) return '请输入apiKey~'
  const add = action === '添加'
  const next = changeList('steam', 'apiKey', data, key, add)
  if (!next) return add ? '该 apiKey 已经在列表中了~' : '该 apiKey 不在列表中~'
  // 群内只报告数量，不回显密钥。
  const summary = (add ? '已添加 apiKey，当前共 ' : '已移出 apiKey，当前剩余 ') + next.length + ' 个'
  if (inGroup) return summary
  const verb = add ? '添加到' : '移出'
  return listReply(`已将${key}${verb}apikey列表了~现在的apikey列表是`, next, summary)
}

const rule = {
  setting: {
    reg: App.getReg('设置\\s*(.*)'),
    fnc: settings
  },
  push: {
    reg: App.getReg('(添加|删除)?(?:推送((?:bot)?[黑白])名单|apikey)(列表)?[\\s+]*(.*)'),
    fnc: async e => {
      if (!e.isMaster) return '只有主人才可以设置哦~'
      const [, action, list, query, value] = rule.push.reg.exec(e.msg)
      const op = query ? undefined : action
      return list ? pushList(e, list, op, value.trim()) : apiKeys(e, op, value.trim())
    }
  }
}

export const app = new App(appInfo, rule).create()
