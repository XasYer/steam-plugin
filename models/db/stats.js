import { sequelize, DataTypes, fn, col } from './base.js'

/**
 * @typedef {Object} GameStatsColumns
 * @property {number} id
 * @property {string} userId 用户id
 * @property {string} groupId 群id
 * @property {string} botId 机器人id
 * @property {string} steamId steamId
 * @property {string} appid 游戏id
 * @property {string} name 游戏名称
 * @property {number} playTotal 游玩总次数
 * @property {number} playTime 游玩总时间
 */
const gameTable = sequelize.define('gameStats', {
  id: {
    type: DataTypes.BIGINT,
    primaryKey: true,
    autoIncrement: true
  },
  userId: {
    type: DataTypes.STRING,
    allowNull: false
  },
  groupId: {
    type: DataTypes.STRING,
    allowNull: false
  },
  botId: {
    type: DataTypes.STRING,
    allowNull: false
  },
  steamId: {
    type: DataTypes.STRING,
    allowNull: false
  },
  appid: {
    type: DataTypes.STRING,
    allowNull: false
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false
  },
  playTotal: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0
  },
  playTime: {
    type: DataTypes.BIGINT,
    allowNull: false,
    defaultValue: 0
  }
}, {
  freezeTableName: true,
  indexes: [{ fields: ['groupId', 'userId', 'botId', 'steamId', 'appid'] }]
})

/**
 * @typedef {Object} UserStatsColumns
 * @property {number} id
 * @property {string} userId 用户id
 * @property {string} groupId 群id
 * @property {string} botId 机器人id
 * @property {string} steamId steamId
 * @property {number} playTotal 游玩总次数
 * @property {number} playTime 游玩总时间 单位秒
 * @property {number} onlineTotal 上线总次数
 * @property {number} onlineTime 在线总时间 单位秒
 */
const userTable = sequelize.define('userStats', {
  id: {
    type: DataTypes.BIGINT,
    primaryKey: true,
    autoIncrement: true
  },
  userId: {
    type: DataTypes.STRING,
    allowNull: false
  },
  groupId: {
    type: DataTypes.STRING,
    allowNull: false
  },
  botId: {
    type: DataTypes.STRING,
    allowNull: false
  },
  steamId: {
    type: DataTypes.STRING,
    allowNull: false
  },
  playTotal: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0
  },
  playTime: {
    type: DataTypes.BIGINT,
    allowNull: false,
    defaultValue: 0
  },
  onlineTotal: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0
  },
  onlineTime: {
    type: DataTypes.BIGINT,
    allowNull: false,
    defaultValue: 0
  }
}, {
  freezeTableName: true,
  indexes: [{ fields: ['groupId', 'userId', 'botId', 'steamId'] }]
})

await userTable.sync()
await gameTable.sync()

async function incrementStats (table, where, increments, transaction, name) {
  const fields = {}
  for (const [field, value] of Object.entries(increments)) {
    fields[field] = sequelize.literal(`${field} + ${value}`)
  }
  const [count] = await table.update(fields, { where, transaction })
  if (count) return

  const row = { ...where, ...increments }
  if (table === gameTable) row.name = name || where.appid
  if (row.playTime && !row.playTotal) row.playTotal = 1
  if (row.onlineTime && !row.onlineTotal) row.onlineTotal = 1
  await table.create(row, { transaction })
}

/** 同一用户一次轮询的上线、下线和游戏切换只更新一次用户表，游戏分别计入各自的统计。 */
export async function record ({ userId, groupId, botId, steamId }, events) {
  const where = { userId: String(userId), groupId: String(groupId), botId: String(botId), steamId }
  const user = {}
  const games = new Map()
  for (const { field, value = 1, appid, name } of events) {
    if (!['playTotal', 'playTime', 'onlineTotal', 'onlineTime'].includes(field)) continue
    if (!Number.isSafeInteger(value) || value <= 0) continue
    user[field] = (user[field] || 0) + value
    if (field === 'playTotal' || field === 'playTime') {
      const id = String(appid)
      if (!games.has(id)) games.set(id, { name, increments: {} })
      const { increments } = games.get(id)
      increments[field] = (increments[field] || 0) + value
    }
  }
  if (!Object.keys(user).length) return false

  await sequelize.transaction(async transaction => {
    await incrementStats(userTable, where, user, transaction)
    for (const [appid, { name, increments }] of games) {
      await incrementStats(gameTable, { ...where, appid }, increments, transaction, name)
    }
  })
  return true
}

export function set (userId, groupId, botId, steamId, appid, name, field, value = 1) {
  return record({ userId, groupId, botId, steamId }, [{ appid, name, field, value: Number(value) }])
}

/**
 * 删除steamId对应的统计数据
 * @param {string} steamId
 * @returns {Promise<boolean>}
 */
export async function del (steamId, transaction) {
  const hasTransaction = !!transaction
  if (!hasTransaction) {
    transaction = await sequelize.transaction()
  }
  try {
    for (const Table of [userTable, gameTable]) {
      await Table.destroy({
        where: {
          steamId
        },
        transaction
      })
    }
    !hasTransaction && await transaction.commit()
  } catch (error) {
    !hasTransaction && await transaction.rollback()
    throw error
  }
  return true
}

/**
 * 获取指定群的Topx: 游戏次数最多的x个游戏, 游戏时间最长的x个游戏, 上线次数最多的x个用户, 在线时间最长的x个用户, 总游戏次数最多的x个用户, 总游戏时间最长的x个用户
 * @param {string} groupId
 * @param {number} limit 获取的数量 默认10
 * @returns {Promise<{
 *   gamePlayTotal: Array<{ appid: string, name: string, steamId: string, playTotal: number }>,
 *   gamePlayTime: Array<{ appid: string, name: string, steamId: string, playTime: number }>,
 *   userOnlineTotal: Array<{ userId: string, botId: string, steamId: string, onlineTotal: number }>,
 *   userOnlineTime: Array<{ userId: string, botId: string, steamId: string, onlineTime: number }>,
 *   userPlayTotal: Array<{ userId: string, botId: string, steamId: string, playTotal: number }>,
 *   userPlayTime: Array<{ userId: string, botId: string, steamId: string, playTime: number }>
 * }>}
 */
export async function getAllByGroupId (groupId, limit = 10) {
  const where = { groupId: String(groupId) }
  const result = {
    gamePlayTotal: [],
    gamePlayTime: [],
    userOnlineTotal: [],
    userOnlineTime: [],
    userPlayTotal: [],
    userPlayTime: []
  }
  const keys = [
    { table: userTable, ret: 'userPlayTotal', key: 'playTotal', type: 'user' },
    { table: userTable, ret: 'userPlayTime', key: 'playTime', type: 'user' },
    { table: userTable, ret: 'userOnlineTotal', key: 'onlineTotal', type: 'user' },
    { table: userTable, ret: 'userOnlineTime', key: 'onlineTime', type: 'user' },
    { table: gameTable, ret: 'gamePlayTotal', key: 'playTotal', type: 'game' },
    { table: gameTable, ret: 'gamePlayTime', key: 'playTime', type: 'game' }
  ]
  for (const i of keys) {
    const options = {
      where,
      attributes: ['botId', 'steamId'],
      limit
    }
    if (i.type === 'game') {
      options.attributes.push('appid', 'name', [fn('SUM', col(i.key)), i.key])
      options.group = ['appid']
      options.order = [
        [fn('SUM', col(i.key)), 'DESC']
      ]
    } else {
      options.attributes.push(i.key, 'userId')
      options.order = [
        [i.key, 'DESC']
      ]
    }
    result[i.ret] = await i.table.findAll(options).then(rows => rows.map(row => row?.dataValues))
  }
  return result
}
