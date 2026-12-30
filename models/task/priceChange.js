import { service } from '../../components/services/registry.js'
import _ from 'lodash'
import { api, db, utils } from '#models'
import { Config } from '#components'
import { sendCard } from './pushCards.js'
import { logger } from '#lib'
import { createTask } from './scheduler.js'

export const { startTimer, stopTimer, callback } = createTask('降价推送', cfg => cfg.priceChange && cfg.priceChangeTime, service('push.priceChange', check))

async function check () {
  const subscriptions = _.groupBy(await db.priceChangePush.getAll(), 'appid')
  const appids = Object.keys(subscriptions)
  if (!appids.length) return

  const infoList = await api.IStoreBrowseService.GetItems(appids, { include_assets: true })
  const expired = []
  const groups = new Map()
  for (const appid of appids) {
    const info = infoList[appid]
    if (!info || (!info.best_purchase_option && !info.is_free)) continue
    const item = utils.steam.getPriceItem(appid, info)
    for (const { id, botId, groupId, lastTime } of subscriptions[appid]) {
      if (!item.price.discount) {
        if (lastTime) expired.push(id)
        continue
      }
      if (lastTime && Config.push.priceChangeType == 1) continue
      const key = JSON.stringify([botId, groupId])
      if (!groups.has(key)) groups.set(key, { botId, groupId, games: [], ids: [] })
      const group = groups.get(key)
      group.games.push({ ...item })
      group.ids.push(id)
    }
  }
  if (expired.length) await db.priceChangePush.updateLastTime(expired, 0)

  for (const { botId, groupId, games, ids } of groups.values()) {
    try {
      if (!await utils.bot.isBotOnline(botId, groupId) || utils.bot.isGroupMuted(botId, groupId)) continue
      for (let i = 0; i < games.length; i += 8) {
        const page = games.slice(i, i + 8)
        const sent = await sendCard({ botId, groupId }, { kind: 'sale', games: page })
        if (sent) await db.priceChangePush.updateLastTime(ids.slice(i, i + page.length), Math.floor(Date.now() / 1000))
      }
    } catch (error) {
      logger.error(`群 ${groupId} 降价推送失败`, error.message)
    }
  }
}
