import { run } from './base.js'
import { findPushes, removePushes, savePush } from './pushQuery.js'

/**
 * @typedef {Object} priceChangePushColumns
 * @property {number} id 表id
 * @property {string} appid appid
 * @property {string} botId 机器人id
 * @property {string} groupId 群组id
 * @property {number} lastTime 最后推送时间 unix时间戳
 */

export function add (appid, botId, groupId, transaction) {
  return savePush('priceChangePush', { appid, botId, groupId }, { transaction })
}

export function del (appid, botId, groupId, transaction) {
  return removePushes('priceChangePush', { appid, botId, groupId }, transaction)
}

export async function updateLastTime (ids, lastTime) {
  if (!ids.length) return 0
  const result = await run(`UPDATE priceChangePush SET lastTime = ?, updatedAt = ?
    WHERE id IN (SELECT value FROM json_each(?))`, [lastTime, new Date(), JSON.stringify(ids)])
  return result.changes
}

export function getOneGroup (groupId) {
  return findPushes('priceChangePush', { scope: { groupId } })
}

export function getAll (filter = true) {
  return findPushes('priceChangePush', { filter })
}
