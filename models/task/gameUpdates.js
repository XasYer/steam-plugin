import { service } from '../../components/services/registry.js'
import _ from 'lodash'
import { db, utils } from '#models'
import { logger } from '#lib'
import { collectionCard, sendCard } from './pushCards.js'
import { playerNames, steamProfile } from '../playerNames.js'

export const pushTimedGames = service('push.timedGames', pushTimedGamesImpl)

// 确认有新增且需要发送后才查 Steam 昵称。同一账号本轮只查一次，QQ 群名片按群获取。
export function createGameSender (steamId, kind, signal) {
  let profile
  return async (target, games) => {
    const { botId, groupId, userId } = target
    try {
      if (signal?.aborted || utils.bot.isGroupMuted(botId, groupId)) return false
      const nickname = await utils.bot.getPushUserName(target)
      if (nickname === false) return utils.bot.isBotOnline(botId, groupId)
      profile ||= steamProfile(steamId)
      const [player, avatar] = await Promise.all([
        profile, userId == '0' ? '' : utils.bot.getUserAvatar(botId, userId, groupId)
      ])
      const { name, steamName } = playerNames(nickname, player.personaname, steamId, userId)
      return await sendCard(target, collectionCard(kind, name, avatar, games, steamName), signal)
    } catch (error) {
      logger.error(`群 ${groupId} ${kind.title || kind} 推送失败`, error.message)
      return false
    }
  }
}

// 正常时沿用原有时间戳。部分群发送失败时，额外保留这些订阅的上次成功时间。
async function pushTimedGamesImpl (subscriptions, prefix, kind, getItems, getGames, signal) {
  const entries = Object.entries(_.groupBy(subscriptions, 'steamId'))
  await utils.request.mapConcurrent(entries, utils.request.getApiConcurrency({ min: 2, perKey: 2, max: 12 }), async ([steamId, targets]) => {
    const key = prefix + steamId
    try {
      const raw = await db.pushState.get(key)
      const progress = raw ? JSON.parse(raw) : 0
      const last = typeof progress === 'number' ? progress : progress.time
      const since = target => progress.retry?.[target.id] ?? last
      const now = Math.floor(Date.now() / 1000)
      const items = await getItems(targets[0])
      if (!items || signal?.aborted) return
      if (!last) {
        await db.pushState.set(key, String(now))
        return
      }
      const earliest = Math.min(...targets.map(since))
      const additions = items.filter(item => item.time > earliest)
      const games = additions.length ? await getGames(additions) : []
      const retry = {}
      const sendGames = createGameSender(steamId, kind, signal)
      for (const target of targets) {
        if (signal?.aborted) return
        const from = since(target)
        const pending = from === earliest ? games : games.filter(game => game.time > from)
        if (pending.length && !await sendGames(target, pending)) {
          retry[target.id] = from
        }
      }
      const failed = Object.keys(retry).length
      if (signal?.aborted || failed === targets.length) return
      await db.pushState.set(key, failed ? JSON.stringify({ time: now, retry }) : String(now))
    } catch (error) {
      logger.error(`Steam ${steamId} ${kind.title || kind}检查失败`, error.message)
    }
  })
}
