import * as db from './base.js'
import { findPushes, removePushes, savePush, subscriptionTables } from './pushQuery.js'

/**
 * @typedef {Object} PushColumns
 * @property {number} id 表id
 * @property {string} userId 用户id
 * @property {string} steamId steamId
 * @property {string} botId 机器人id
 * @property {string} groupId 群组id
 * @property {boolean} play 是否开启游玩推送
 * @property {boolean} state 是否开启状态推送
 * @property {boolean} inventory 是否开启库存推送
 * @property {boolean} wishlist 是否开启愿望单推送
 */

const defaultColumns = { play: true, state: true, inventory: false, wishlist: false }

export function set (userId, steamId, botId, groupId, columns = {}, transaction) {
  return savePush('push', { userId, steamId, botId, groupId }, { columns, transaction })
}

export async function getAllByUserIdAndGroupId (userId, groupId) {
  if (!groupId) return []
  return findPushes('push', { scope: { userId, groupId } })
}

export function delBySteamId (steamId, transaction) {
  return removePushes('push', { steamId }, transaction)
}

// 停用或卸载后仍能按群清理订阅。表名只来自数据库模块，条件与参数由下方两个入口提供。
function delGroupPushes (groupId, condition, value) {
  return db.transaction(async tx => {
    const params = [String(groupId), value]
    const where = 'WHERE groupId = ? AND ' + condition
    let changes = 0
    for (const table of ['push', ...subscriptionTables]) {
      changes += (await tx.run('DELETE FROM ' + table + ' ' + where, params)).changes
    }
    return changes
  })
}

export async function delByUserIdAndGroupId (userId, groupId) {
  if (!groupId || !userId || userId == '0') return 0
  return delGroupPushes(groupId, 'userId = ?', String(userId))
}

export async function clearLeftUsers (groupId, memberIds) {
  if (!groupId || !memberIds?.length) return 0
  return delGroupPushes(groupId, 'userId NOT IN (SELECT value FROM json_each(?))', JSON.stringify(['0', ...memberIds.map(String)]))
}

export function getAll (columns = defaultColumns, filter = true) {
  return findPushes('push', { columns, filter })
}

export async function setNA (userId, steamId) {
  const result = await db.run("UPDATE push SET userId = ?, updatedAt = ? WHERE steamId = ? AND userId = '0'",
    [String(userId), new Date(), String(steamId)])
  return result.changes
}

export function getAllByGroupId (groupId, columns = defaultColumns) {
  return findPushes('push', { scope: { groupId }, columns })
}

export function getAllByUserIds (userList, columns = defaultColumns) {
  return findPushes('push', { scope: { userId: userList }, columns })
}
