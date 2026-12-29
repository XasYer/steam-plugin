import { findPushes } from './pushQuery.js'
import { sequelize, DataTypes, Op } from './base.js'

/**
 * @typedef {Object} priceChangePushColumns
 * @property {number} id 表id
 * @property {string} appid appid
 * @property {string} botId 机器人id
 * @property {string} groupId 群组id
 * @property {number} lastTime 最后推送时间 unix时间戳
 */

export const table = sequelize.define('priceChangePush', {
  id: {
    type: DataTypes.BIGINT,
    primaryKey: true,
    autoIncrement: true
  },
  appid: {
    type: DataTypes.STRING,
    allowNull: false
  },
  botId: {
    type: DataTypes.STRING,
    allowNull: false
  },
  groupId: {
    type: DataTypes.STRING,
    allowNull: false
  },
  lastTime: {
    type: DataTypes.BIGINT,
    defaultValue: 0
  }
}, {
  freezeTableName: true,
  indexes: [{ fields: ['groupId', 'botId', 'appid'] }]
})

await table.sync()

/**
 * 添加一个推送群
 * @param {string} appid
 * @param {string} botId
 * @param {string} groupId
 * @param {import('sequelize').Transaction?} transaction
 * @returns {Promise<priceChangePushColumns>}
 */
export async function add (appid, botId, groupId, transaction) {
  appid = String(appid)
  botId = String(botId)
  groupId = String(groupId)
  // 判断是否存在
  const data = await table.findOne({
    where: {
      appid,
      botId,
      groupId
    }
  }).then(i => i?.dataValues)
  if (data) {
    return data
  }
  return await table.create({
    appid,
    botId,
    groupId
  }, { transaction }).then(result => result?.dataValues)
}

/**
 * 删除推送群
 * @param {string} appid
 * @param {string} botId
 * @param {string} groupId
 * @param {import('sequelize').Transaction?} [transaction]
 * @returns {Promise<number>}
 */
export async function del (appid, botId, groupId, transaction) {
  appid = String(appid)
  botId = String(botId)
  groupId = String(groupId)
  return await table.destroy({
    where: {
      appid,
      botId,
      groupId
    },
    transaction
  }).then(result => result?.[0])
}

/**
 * 仅更新本次成功推送或已结束折扣的订阅
 * @param {number[]} ids 订阅行 ID
 * @param {number} lastTime
 * @returns {Promise<number>}
 */
export async function updateLastTime (ids, lastTime) {
  if (!ids.length) {
    return 0
  }
  return await table.update({
    lastTime
  }, {
    where: {
      id: { [Op.in]: ids }
    }
  }).then(result => result?.[0])
}

/**
 * 获得一个群所有的开启推送列
 * @param {string} groupId
 * @returns {Promise<priceChangePushColumns[]>}
 */
export function getOneGroup (groupId) {
  return findPushes(table, { scope: { groupId: String(groupId) } })
}

/**
 * 获取所有推送群组
 * @param {boolean} [filter=true] 是否使用黑白名单查找 默认开启
 * @returns {Promise<priceChangePushColumns[]>}
 */
export function getAll (filter = true) {
  return findPushes(table, { filter })
}
