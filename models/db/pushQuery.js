import { Config } from '#components'
import { createPool } from '../utils/pool.js'
import { Op, sequelize } from './base.js'

// SQLite 同时只允许一个写事务，避免并发 BEGIN 占满工作线程，阻塞持锁事务提交。
const queueWrite = createPool(() => 1)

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

// 订阅表只有普通索引，查重与写入必须在同一写事务内，避免并发请求各新增一条。
export function savePush (table, where, { columns, transaction }) {
  async function write (tx) {
    const current = await table.findOne({ where, transaction: tx })
    if (!current) {
      const created = await table.create({ ...where, ...columns }, { transaction: tx })
      return created.dataValues
    }
    // 家庭和降价订阅重复添加时返回原记录，个人订阅只更新指定开关并返回受影响的行数。
    if (!columns) return current.dataValues
    const [count] = await table.update(columns, { where, transaction: tx })
    return count
  }

  if (transaction) return write(transaction)
  return queueWrite(() => sequelize.transaction({ type: 'IMMEDIATE' }, write))
}
