import _ from 'lodash'
import { Config, Render } from '#components'
import { utils } from '#models'
import { logger, redis, segment } from '#lib'

/** 单群发送失败不影响其他群。按退群开关跳过的消息不补发。 */
export async function sendGames (target, title, games) {
  const { botId, groupId } = target
  try {
    const name = await utils.bot.getPushUserName(target)
    if (name === false) return utils.bot.isBotOnline(botId, groupId)
    if (Config.push.pushMode == 1) {
      for (const game of games) {
        const text = game.detail
          ? `\n${game.name}\n时间: ${game.detail}\n${game.desc}`
          : ` ${game.name}`
        const msg = [segment.image(game.image), `[Steam] ${name}的${title}:${text}`]
        if (await utils.bot.sendGroupMsg(botId, groupId, msg) === false) return false
      }
    } else {
      const img = await Render.render('inventory/index', {
        data: [{ title: `${name}的${title}`, games: games.map(game => ({ ...game })) }]
      })
      if (!img || typeof img === 'string') throw new Error('图片生成失败')
      if (await utils.bot.sendGroupMsg(botId, groupId, img) === false) return false
    }
    return true
  } catch (error) {
    logger.error(`群 ${groupId} ${title}推送失败`, error.message)
    return false
  }
}

// 正常时沿用原有时间戳。部分群发送失败时，额外保留这些订阅的上次成功时间。
export async function pushTimedGames (subscriptions, prefix, title, getItems, getGames) {
  for (const [steamId, targets] of Object.entries(_.groupBy(subscriptions, 'steamId'))) {
    const key = prefix + steamId
    try {
      const raw = await redis.get(key)
      const progress = raw ? JSON.parse(raw) : 0
      const last = typeof progress === 'number' ? progress : progress.time
      const since = target => progress.retry?.[target.id] ?? last
      const now = Math.floor(Date.now() / 1000)
      const items = await getItems(targets[0])
      if (!items) continue
      if (!last) {
        await redis.set(key, String(now))
        continue
      }
      const earliest = Math.min(...targets.map(since))
      const additions = items.filter(item => item.time > earliest)
      const games = additions.length ? await getGames(additions) : []
      const retry = {}
      for (const target of targets) {
        const from = since(target)
        const pending = from === earliest ? games : games.filter(game => game.time > from)
        if (pending.length && !await sendGames(target, title, pending)) {
          retry[target.id] = from
        }
      }
      const failed = Object.keys(retry).length
      if (failed === targets.length) continue
      await redis.set(key, failed ? JSON.stringify({ time: now, retry }) : String(now))
    } catch (error) {
      logger.error(`Steam ${steamId} ${title}检查失败`, error.message)
    }
  }
}
