import { findPushes, removePushes, savePush } from './pushQuery.js'

/**
 * @typedef {Object} familyInventoryPushColumns
 * @property {number} id 表id
 * @property {string} userId 用户id
 * @property {string} steamId steamId
 * @property {string} botId 机器人id
 * @property {string} groupId 群组id
 */

export function add (userId, steamId, botId, groupId, transaction) {
  return savePush('familyInventoryPush', { userId, steamId, botId, groupId }, { transaction })
}

export function del (userId, steamId, botId, groupId, transaction) {
  // 解绑时清理整个账号，退订时必须同时指定机器人和群。
  const scope = botId == null && groupId == null ? { userId, steamId } : { userId, steamId, botId, groupId }
  return removePushes('familyInventoryPush', scope, transaction)
}

export function getAllByGroupId (groupId) {
  return findPushes('familyInventoryPush', { scope: { groupId } })
}

export function getAll (filter = true) {
  return findPushes('familyInventoryPush', { filter })
}
