import { Config } from '#components'
import { db, deals, group, utils } from '#models'
import { logger } from '#lib'
import { createTask } from './scheduler.js'
import { sendCard } from './pushCards.js'

export const { startTimer, stopTimer, callback } = createTask('优惠推送', cfg => cfg.communityDealTime, check)

async function sendMessage (subscription, message) {
  if (!message || message === Config.tips.makeImageFailedTips) return false
  if (!group.checkPushAllowed(subscription.botId, subscription.groupId)) return false
  if (utils.bot.isGroupMuted(subscription.botId, subscription.groupId)) return false
  if (!await utils.bot.isBotOnline(subscription.botId, subscription.groupId)) return false
  if (!await db.subscription.isCurrent(subscription)) return false
  const result = await utils.bot.sendGroupMsg(subscription.botId, subscription.groupId, message)
  return result !== false && result != null
}

async function sendSaleAlert (subscription, price, reason, source) {
  if (!group.checkPushAllowed(subscription.botId, subscription.groupId)) return false
  if (utils.bot.isGroupMuted(subscription.botId, subscription.groupId)) return false
  if (!await utils.bot.isBotOnline(subscription.botId, subscription.groupId)) return false
  if (!await db.subscription.isCurrent(subscription)) return false

  if (price.discount > 0) {
    return sendCard(subscription, {
      kind: 'sale',
      games: [{
        appid: price.appid,
        name: price.name,
        image: price.image,
        price: {
          discount: price.discount,
          current: price.formatted,
          original: price.originalFormatted
        },
        desc: `${reason}${source}`
      }]
    })
  }
  const text = `Steam ${reason}${source}\n${price.name} · ${group.formatMoney(price.cents, price.currency)}\nhttps://store.steampowered.com/app/${price.appid}/`
  const result = await utils.bot.sendGroupMsg(subscription.botId, subscription.groupId, text)
  return result !== false && result != null
}

async function check () {
  const all = await db.subscription.list()
  const subscriptions = all.filter(item => ['giveaway', 'wishlist', 'targetPrice', 'low'].includes(item.kind))
  if (!subscriptions.length) return

  const checkedPrices = new Map()
  let free
  for (const subscription of subscriptions) {
    if (!group.checkPushAllowed(subscription.botId, subscription.groupId)) continue
    try {
      const { kind, target, config, state: previous = {} } = subscription
      if (kind === 'giveaway') {
        free ??= await deals.giveaways()
        const fresh = free.filter(item => !(previous?.ids || []).includes(item.id))
        const batch = fresh.slice(0, 10)
        if (!batch.length || await sendMessage(subscription, deals.formatGiveaways(batch))) {
          const sentIds = new Set([...(previous?.ids || []), ...batch.map(item => item.id)])
          await db.subscription.setState(subscription, { ids: [...sentIds].slice(-1000) })
        }
      } else if (kind === 'wishlist' && Config.steam.apiKey.length) {
        const { games, readable, total } = await deals.sharedWishlist(subscription.botId, subscription.groupId)
        if (!readable) continue
        const known = new Set(previous?.ids || [])
        const fresh = games.filter(game => !known.has(game.signature))
        const limit = Math.max(1, Number(Config.other.statsCount) || 10)
        const batch = fresh.slice(0, limit)
        if (batch.length && utils.bot.isGroupMuted(subscription.botId, subscription.groupId)) continue
        if (!batch.length || await sendMessage(subscription, await deals.renderWishlistDeals('共同愿望单新优惠', { games: batch, readable, total }))) {
          batch.forEach(game => known.add(game.signature))
          const nextIds = readable === total
            ? games.filter(game => known.has(game.signature)).map(game => game.signature)
            : [...known]
          await db.subscription.setState(subscription, { ids: nextIds })
        }
      } else if (kind === 'targetPrice' || kind === 'low') {
        if (!checkedPrices.has(target)) {
          const price = await deals.currentPrice(target)
          checkedPrices.set(target, price ? { price, history: await deals.priceHistory(price) } : null)
        }
        const data = checkedPrices.get(target)
        if (!data) continue
        const { price, history } = data
        if (config.currency !== price.currency || config.country !== price.country) continue
        const low = history.external || history.local
        const reached = kind === 'targetPrice'
          ? price.cents <= config.cents
          : Boolean(low) && price.cents <= low.cents
        const signature = reached ? String(price.cents) : ''
        if (signature && previous?.signature !== signature) {
          const reason = kind === 'targetPrice'
            ? '达到目标价格'
            : price.cents < low.cents ? '刷新史低' : '平史低'
          const source = kind === 'low' ? ` · ${history.external ? 'ITAD Steam' : '本地观测'}` : ''
          if (!await sendSaleAlert(subscription, price, reason, source)) continue
        }
        await db.subscription.setState(subscription, { signature })
      }
    } catch (error) {
      logger.error(`Steam ${subscription.kind} 优惠检查失败`, error.status || error.code || error.message)
    }
  }
}
