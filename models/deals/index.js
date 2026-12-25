import axios from 'axios'
import moment from 'moment'
import _ from 'lodash'
import { HttpProxyAgent } from 'http-proxy-agent'
import { HttpsProxyAgent } from 'https-proxy-agent'
import { api, db, group, utils } from '#models'
import { Config, Render } from '#components'
import { logger } from '#lib'

function proxyConfig () {
  if (!Config.steam.proxy) return {}
  return {
    httpAgent: new HttpProxyAgent(Config.steam.proxy),
    httpsAgent: new HttpsProxyAgent(Config.steam.proxy)
  }
}

async function gamerPowerGiveaways () {
  const res = await axios.get('https://www.gamerpower.com/api/giveaways', {
    ...proxyConfig(),
    params: { platform: 'steam', type: 'game' },
    timeout: 15000,
    validateStatus: status => status === 200 || status === 201
  })
  if (!Array.isArray(res.data)) {
    if (res.status === 201) return []
    throw new Error('免费游戏数据源暂不可用')
  }
  return res.data
    .filter(item =>
      item.type === 'Game' &&
      /\bSteam\b/i.test(item.platforms || '') &&
      item.status === 'Active' &&
      (item.end_date === 'N/A' || !item.end_date || moment(item.end_date, 'YYYY-MM-DD HH:mm:ss', true).isAfter(moment()))
    )
    .map(item => ({
      id: `gamerpower:${item.id}`,
      name: item.title,
      end: item.end_date === 'N/A' ? '截止时间待确认' : item.end_date,
      link: item.gamerpower_url || item.open_giveaway_url,
      source: 'GamerPower（可能有领取条件）'
    }))
}

async function steamGiveaways () {
  const featured = await api.store.featuredcategories()
  const candidates = (featured.specials?.items || []).filter(
    item => item.type === 0 && item.discount_percent === 100 && item.original_price > 0 && item.final_price === 0
  )
  const entries = []
  for (const item of candidates) {
    const info = await api.store.appdetails(item.id).catch(() => null)
    if (info?.type !== 'game' || info.price_overview?.final !== 0 || info.price_overview?.initial <= 0) continue
    entries.push({
      id: `steam:${item.id}`,
      name: info.name,
      end: item.discount_expiration ? moment.unix(item.discount_expiration).format('YYYY-MM-DD HH:mm') : '截止时间待确认',
      link: `https://store.steampowered.com/app/${item.id}/`,
      source: 'Steam 商店'
    })
  }
  return entries
}

export async function giveaways () {
  const results = await Promise.allSettled([steamGiveaways(), gamerPowerGiveaways()])
  if (results.every(result => result.status === 'rejected')) {
    throw new Error('免费游戏数据源暂不可用，请稍后再试~')
  }
  return results.flatMap(result => result.status === 'fulfilled' ? result.value : [])
}

export function formatGiveaways (items) {
  if (!items.length) return '暂时没有检测到 Steam 限时赠送游戏哦~'
  return [
    'Steam 喜加一',
    ...items.slice(0, 10).map(item => `${item.name} · ${item.source}\n截止 ${item.end || '待确认'}（来源时间）\n${item.link}`),
    '领取条件和地区限制以活动页面为准'
  ].join('\n\n')
}

export async function currentPrice (appid) {
  const item = await api.store.appdetails(appid)
  const price = group.priceAmount(item)
  if (!price || item.is_free) return null
  const discount = price.initial > price.cents ? Math.round((1 - price.cents / price.initial) * 100) : 0
  return {
    ...price,
    discount,
    originalFormatted: item.price_overview?.initial_formatted || group.formatMoney(price.initial, price.currency),
    appid: String(appid),
    name: item.name || String(appid),
    image: item.header_image || utils.steam.getHeaderImgUrlByAppid(appid),
    country: String(Config.other.countryCode).toUpperCase()
  }
}

/** 查询 IsThereAnyDeal 在当前地区 Steam 商店的历史最低价（需配置 itadApiKey）。 */
export async function externalLow (price) {
  const key = Config.other.itadApiKey
  if (!key) return null
  try {
    const client = axios.create({
      ...proxyConfig(),
      baseURL: 'https://api.isthereanydeal.com',
      timeout: 10000,
      params: { key }
    })
    const lookup = await client.get('/games/lookup/v1', { params: { appid: price.appid } })
    const id = lookup.data?.game?.id
    if (!id) return null
    const res = await client.post('/games/storelow/v2', [id], { params: { country: price.country, shops: '61' } })
    const low = res.data?.find?.(entry => entry.id === id)?.lows?.find?.(entry => entry.shop?.id === 61 || entry.shop?.name === 'Steam')
    if (!low || low.price?.currency !== price.currency) return null
    const cents = Number(low.price.amountInt ?? Math.round(Number(low.price.amount) * 100))
    return Number.isInteger(cents) && cents >= 0
      ? { cents, day: low.timestamp?.slice(0, 10), source: 'IsThereAnyDeal · Steam' }
      : null
  } catch (error) {
    logger.debug('ITAD 历史低价查询失败', price.appid, error.response?.status || error.code || error.message)
    return null
  }
}

export async function recordPrice (price) {
  await db.priceHistory.savePrice({ ...price, day: moment().format('YYYY-MM-DD') })
}

export async function priceHistory (price) {
  const [local, external] = await Promise.all([
    db.priceHistory.getLow(price.country, price.appid, price.currency),
    externalLow(price)
  ])
  await recordPrice(price)
  return { local, external }
}

export function formatPriceHistory (price, history) {
  const local = history.local && history.local.cents <= price.cents
    ? history.local
    : { cents: price.cents, day: moment().format('YYYY-MM-DD') }
  const lines = [
    `${price.name} · ${price.country}`,
    `当前售价 ${group.formatMoney(price.cents, price.currency)}`,
    `本 Bot 观测最低 ${group.formatMoney(local.cents, price.currency)}（${local.day}）`
  ]
  if (history.external) {
    const lowCents = Math.min(history.external.cents, price.cents)
    const daySuffix = history.external.day && history.external.cents <= price.cents ? ` · ${history.external.day}` : ''
    lines.push(`ITAD Steam 历史最低 ${group.formatMoney(lowCents, price.currency)}${daySuffix}`)
  } else {
    lines.push('ITAD 历史价格暂不可用，本地记录会从首次查询或订阅起积累')
  }
  lines.push(`https://store.steampowered.com/app/${price.appid}/`)
  return lines.join('\n')
}

export async function sharedWishlist (botId, groupId) {
  const members = await group.getGroupMembers(botId, groupId)
  const counts = new Map()
  let readable = 0
  for (const batch of _.chunk(members, 4)) {
    const results = await Promise.allSettled(batch.map(member => api.IWishlistService.GetWishlist(member.steamId)))
    for (const result of results) {
      if (result.status !== 'fulfilled') continue
      readable++
      for (const id of new Set(result.value.map(item => String(item.appid)))) {
        counts.set(id, (counts.get(id) || 0) + 1)
      }
    }
  }
  const common = [...counts.entries()].filter(([, count]) => count >= 2).sort((a, b) => b[1] - a[1])
  if (!common.length) return { games: [], readable, total: members.length }

  const info = await api.IStoreBrowseService.GetItems(common.map(([appid]) => appid), { include_assets: true })
  const games = common
    .filter(([appid]) => info[appid]?.best_purchase_option?.discount_pct > 0)
    .map(([appid, count]) => {
      const item = info[appid]
      return {
        appid,
        name: item.name,
        count,
        image: utils.steam.getHeaderImgUrlByAppid(appid, 'apps', item.assets?.header),
        price: utils.steam.generatePrice(item.best_purchase_option, item.is_free),
        desc: `${count} 人愿望单`,
        signature: `${appid}:${item.best_purchase_option.final_price_in_cents}`
      }
    })
  return { games, readable, total: members.length }
}

export async function renderWishlistDeals (title, { games, readable, total }) {
  const limit = Math.max(1, Number(Config.other.statsCount) || 10)
  const list = games.slice(0, limit)
  if (!list.length) {
    return `已查询 ${readable}/${total} 位群友，暂时没有共同愿望单中的折扣游戏~`
  }
  return Render.render('report/index', {
    title,
    badge: `共 ${games.length} 款`,
    summary: `已查询 ${readable}/${total} 位群友的公开愿望单`,
    note: '按愿望单人数排列',
    sections: [{
      layout: 'cards',
      items: list.map((game, index) => ({
        ...game,
        rank: String(index + 1).padStart(2, '0')
      }))
    }]
  })
}
