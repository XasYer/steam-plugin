import { service } from '../../components/services/registry.js'
import _ from 'lodash'
import { api, db, utils } from '#models'
import { logger } from '#lib'
import { createTask } from './scheduler.js'
import { createGameSender } from './gameUpdates.js'
import { readMany } from './cache.js'

const retryKey = 'steam-plugin:user-inventory-retry:'

export const { startTimer, stopTimer, callback } = createTask('库存推送', cfg => cfg.userInventoryChange && cfg.userInventoryTime, service('push.userInventory', check))

async function check () {
  const subscriptions = _.groupBy(await db.push.getAll({ inventory: true }), 'steamId')
  const steamIds = Object.keys(subscriptions)
  const pending = await readMany(steamIds.map(id => retryKey + id))
  await utils.request.mapConcurrent(steamIds, utils.request.getApiConcurrency({ min: 2, perKey: 2, max: 12 }), async (steamId, index) => {
    try {
      await checkUser(steamId, subscriptions[steamId], pending[index])
    } catch (error) {
      logger.error(`Steam ${steamId} 库存检查失败`, error.message)
    }
  })
}

async function checkUser (steamId, targets, pending) {
  const games = await api.IPlayerService.GetOwnedGames(steamId)
  // 库存设为私密也会返回空列表，不覆盖已有快照。
  if (!games.length) return
  const previous = await db.userInventory.get(steamId)
  const ids = games.map(game => game.appid)
  if (!previous?.length) {
    await db.userInventory.set(steamId, ids)
    return
  }
  const owned = new Set(previous)
  const additions = games.filter(game => !owned.has(game.appid))
  const changed = additions.length || previous.length !== ids.length
  if (!changed && !pending) return

  // 快照由同一 Steam 账号共享，只有部分群失败时才单独保存待补发的游戏 ID。
  const missed = pending ? JSON.parse(pending) : {}
  const byId = pending ? _.keyBy(games, 'appid') : {}
  const retry = {}
  const sendGames = createGameSender(steamId, 'inventory')
  for (const target of targets) {
    const backlog = (missed[target.id] || []).map(id => byId[id]).filter(Boolean)
    const items = _.unionBy(backlog, additions, 'appid').map(({ appid, name }) => ({
      appid,
      name,
      image: utils.steam.getHeaderImgUrlByAppid(appid)
    }))
    if (items.length && !await sendGames(target, items)) {
      retry[target.id] = items.map(item => item.appid)
    }
  }

  const failed = Object.keys(retry).length
  if (failed === targets.length) return
  // 快照和待补发记录同时提交，避免重启后已成功的群收到重复消息。
  if (!failed && !pending) return db.userInventory.set(steamId, ids)
  await db.transaction(async () => {
    if (failed) await db.pushState.set(retryKey + steamId, JSON.stringify(retry))
    else await db.pushState.del(retryKey + steamId)
    if (changed) await db.userInventory.set(steamId, ids)
  })
}
