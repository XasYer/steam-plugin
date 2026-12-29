import { Config } from '#components'
import { Op } from './base.js'

function idFilter (allow, deny) {
  if (allow.length) return { [Op.in]: allow.map(String) }
  if (deny.length) return { [Op.notIn]: deny.map(String) }
}

// 只有发送任务应用黑白名单。管理界面按指定群或用户查询，保留已屏蔽的订阅。
export async function findPushes (table, { filter, scope, columns = {} }) {
  const where = { ...scope }
  if (Object.keys(columns).length) where[Op.or] = columns
  if (filter) {
    const { whiteGroupList, blackGroupList, whiteBotList, blackBotList } = Config.push
    const group = idFilter(whiteGroupList, blackGroupList)
    const bot = idFilter(whiteBotList, blackBotList)
    if (group) where.groupId = group
    if (bot) where.botId = bot
  }

  // SQLite 的 raw 查询会把布尔列返回为数字，保留 Sequelize 的类型转换。
  const rows = await table.findAll({ where })
  return rows.map(row => row.dataValues)
}
