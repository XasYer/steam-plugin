import _ from 'lodash'
import { api, db, utils } from '#models'
import { Config } from '#components'

// 群级重型查询并发去重：多人同时触发相同群查询时复用同一次在途执行。
const inFlightTasks = new Map()

export function runSingleFlight (key, fn) {
  if (inFlightTasks.has(key)) return inFlightTasks.get(key)
  const promise = Promise.resolve().then(fn).finally(() => {
    if (inFlightTasks.get(key) === promise) inFlightTasks.delete(key)
  })
  inFlightTasks.set(key, promise)
  return promise
}

// Steam 商店支持多人/联机的分类 ID
const multiplayerCategories = new Set([1, 9, 20, 24, 27, 36, 37, 38, 39, 47, 48, 49])

export function formatHours (minutes) {
  return `${(Math.max(0, Number(minutes) || 0) / 60).toFixed(1)} h`
}

export function formatMoney (cents, currency) {
  return `${currency} ${(cents / 100).toFixed(2)}`
}

export function canManage (e) {
  return Boolean(e.isMaster || e.isAdmin || e.isOwner || ['owner', 'admin'].includes(e.sender?.role))
}

export function checkPushAllowed (botId, groupId) {
  if (!utils.bot.checkGroup(groupId).success) return false
  const { whiteBotList, blackBotList } = Config.push
  if (whiteBotList.length) return whiteBotList.map(String).includes(String(botId))
  return !blackBotList.map(String).includes(String(botId))
}

/** 获取当前群内所有已绑定 Steam 的群成员（按 steamId 去重）。 */
export async function getGroupMembers (botId, groupId) {
  const memberIds = new Set((await utils.bot.getGroupMemberList(botId, groupId)).map(String))
  if (!memberIds.size) {
    throw new Error('暂时无法获取本群成员列表，请稍后再试~')
  }
  const bindings = (await db.user.getAll()).filter(user => user.isBind && memberIds.has(String(user.userId)))
  return _.uniqBy(bindings, 'steamId')
}

/** 批量读取群成员的公开游戏库，跳过私密或空库账号。 */
export async function getMemberLibraries (members) {
  const results = await utils.request.mapConcurrent(members, utils.request.getApiConcurrency(), async member => {
    try {
      const games = await api.IPlayerService.GetOwnedGames(member.steamId)
      return games.length ? { ...member, games } : null
    } catch {
      return null
    }
  })
  return results.filter(Boolean)
}

/** 解析 AppID、Steam 商店链接或游戏关键词为 AppID。 */
export async function resolveAppid (query) {
  const text = String(query || '').trim()
  if (!text) return null
  if (/^\d+$/.test(text)) return text
  const match = text.match(/^https?:\/\/store\.steampowered\.com\/app\/(\d+)/i)
  if (match) return match[1]
  const html = await api.store.search(text)
  return html.match(/data-ds-appid="(\d+)"/)?.[1] || null
}

/** 按游戏聚合群友拥有人数、在线人数与总游玩时长。 */
export function aggregateOwnedGames (members) {
  const map = new Map()
  for (const member of members) {
    for (const game of member.games) {
      const appid = String(game.appid)
      let entry = map.get(appid)
      if (!entry) {
        entry = { appid, name: game.name, owners: [], minutes: 0, online: 0 }
        map.set(appid, entry)
      }
      if (entry.owners.some(owner => owner.steamId === member.steamId)) continue
      entry.owners.push(member)
      entry.minutes += Number(game.playtime_forever) || 0
      if (member.online) entry.online++
    }
  }
  return [...map.values()].sort(
    (a, b) => b.owners.length - a.owners.length || b.online - a.online || b.minutes - a.minutes
  )
}

export function isMultiplayer (item) {
  return item?.type === 0 && Boolean(item.categories?.supported_player_categoryids?.some(id => multiplayerCategories.has(Number(id))))
}

export function summarizeLibrary (games) {
  const played = games.filter(game => Number(game.playtime_forever) > 0)
  return {
    total: games.length,
    unplayed: games.length - played.length,
    minutes: played.reduce((sum, game) => sum + Number(game.playtime_forever), 0),
    lastPlayed: played.reduce((latest, game) => Math.max(latest, Number(game.rtime_last_played) || 0), 0),
    top: [...played].sort((a, b) => b.playtime_forever - a.playtime_forever)
  }
}

export function summarizePrices (items) {
  let cents = 0
  let priced = 0
  for (const item of items) {
    if (item?.is_free) {
      priced++
      continue
    }
    if (item?.best_purchase_option?.included_game_count > 1) continue
    const raw = item?.best_purchase_option?.original_price_in_cents ?? item?.best_purchase_option?.final_price_in_cents
    if (raw != null && raw !== '' && Number.isFinite(Number(raw)) && Number(raw) >= 0) {
      cents += Number(raw)
      priced++
    }
  }
  return { cents, priced }
}

export function priceAmount (item) {
  const price = item?.price_overview
  if (!price || !price.currency || price.final == null || !Number.isInteger(Number(price.final)) || Number(price.final) < 0) {
    return null
  }
  return {
    currency: price.currency,
    cents: Number(price.final),
    initial: Number(price.initial),
    formatted: price.final_formatted || String(Number(price.final) / 100)
  }
}

export { buildLibraryReport } from './library.js'
