import { delBySteamId } from './push.js'
import { sequelize, DataTypes } from './base.js'
import { del as statsDel } from './stats.js'
import { del as tokenDel } from './token.js'
import { del as familyInventoryDel } from './familyInventoryPush.js'

/**
 * @typedef {Object} UserColumns
 * @property {number} id 表id
 * @property {string} userId 用户id
 * @property {string} steamId steamId
 * @property {boolean} isBind 是否绑定
 */

const table = sequelize.define('user', {
  id: {
    type: DataTypes.BIGINT,
    primaryKey: true,
    autoIncrement: true
  },
  userId: {
    type: DataTypes.STRING,
    allowNull: false
  },
  steamId: {
    type: DataTypes.STRING,
    unique: true,
    allowNull: false
  },
  isBind: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  }
}, {
  freezeTableName: true
})

await table.sync()

/**
 * 添加steamId到userId
 * @param {string} userId
 * @param {string} steamId
 * @returns {Promise<UserColumns|null>}
 */
export async function add (userId, steamId) {
  userId = String(userId)
  steamId = String(steamId)
  return sequelize.transaction({ type: 'IMMEDIATE' }, async transaction => {
    await table.update({ isBind: false }, { where: { userId, isBind: true }, transaction })
    const user = await table.create({ userId, steamId, isBind: true }, { transaction })
    return user.dataValues
  })
}

/**
 * 切换userId绑定的steamId
 * @param {string} userId
 * @param {string} steamId
 * @param {boolean} isBind 是否绑定
 */
export async function set (userId, steamId, isBind = true) {
  userId = String(userId)
  steamId = String(steamId)
  return sequelize.transaction({ type: 'IMMEDIATE' }, async transaction => {
    const target = await table.findOne({ where: { userId, steamId }, transaction })
    if (!target) return [0]
    if (isBind) {
      await table.update({ isBind: false }, { where: { userId, isBind: true }, transaction })
    }
    return table.update({ isBind }, { where: { userId, steamId }, transaction })
  })
}

/**
 * 删除userId的steamId
 * @param {string} userId
 * @param {string} steamId
 * @returns {Promise<number>}
 */
export async function del (userId, steamId) {
  userId = String(userId)
  steamId = String(steamId)
  return sequelize.transaction({ type: 'IMMEDIATE' }, async transaction => {
    const target = await table.findOne({ where: { userId, steamId }, transaction })
    if (!target) return 0
    await table.destroy({ where: { userId, steamId }, transaction })
    if (target.isBind) {
      const replacement = await table.findOne({ where: { userId }, order: [['id', 'ASC']], transaction })
      if (replacement) await replacement.update({ isBind: true }, { transaction })
    }
    // 删除steamId对应的所有推送数据及授权信息
    await delBySteamId(steamId, transaction)
    await statsDel(steamId, transaction)
    await familyInventoryDel(userId, steamId, undefined, undefined, transaction)
    await tokenDel(userId, steamId, transaction)
    return 1
  })
}

/**
 * 获取userId绑定的steamId
 * @param {string} userId
 * @returns {Promise<string|null>}
 */
export async function getBind (userId) {
  userId = String(userId)
  return await table.findOne({
    where: {
      userId,
      isBind: true
    }
  }).then(result => result?.steamId)
}

/**
 * 根据steamId获取数据
 * @param {string} steamId
 * @returns {Promise<UserColumns|null>}
 */
export async function getBySteamId (steamId) {
  return await table.findOne({
    where: {
      steamId
    }
  }).then(result => result?.dataValues)
}

/**
 * 根据userId获取所有对应的数据
 * @param {string} userId
 * @returns {Promise<UserColumns[]>}
 */
export async function getAllByUserId (userId) {
  userId = String(userId)
  return await table.findAll({
    where: {
      userId
    }
  }).then(result => result?.map(i => i.dataValues))
}

/**
 * 获取所有steamId以及对应的userId
 * @returns {Promise<UserColumns[]>}
 */
export async function getAll () {
  return await table.findAll().then(result => result?.map(i => i.dataValues))
}

/**
 * 获得绑定的steamId数量
 * @returns {Promise<number>}
 */
export async function count () {
  return await table.count()
}
