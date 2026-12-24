import _ from 'lodash'
import { api, db, utils } from '#models'
import { Config, Render } from '#components'
import { logger } from '#lib'
import { createTask } from './scheduler.js'

export const { startTimer, callback } = createTask('降价推送', cfg => cfg.priceChange && cfg.priceChangeTime, check)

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
      if (!await utils.bot.isBotOnline(botId, groupId)) continue
      const img = await Render.render('inventory/index', {
        data: [{ title: 'Steam降价推送', games }]
      })
      if (!img || typeof img === 'string') throw new Error('降价图片生成失败')
      const sent = await utils.bot.sendGroupMsg(botId, groupId, img)
      if (sent !== false) await db.priceChangePush.updateLastTime(ids, Math.floor(Date.now() / 1000))
    } catch (error) {
      logger.error(`群 ${groupId} 降价推送失败`, error.message)
    }
  }
}
