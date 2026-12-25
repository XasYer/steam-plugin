import _ from 'lodash'
import { db, utils } from '#models'
import { logger, segment } from '#lib'
import { Config, Render } from '#components'
import { createTask } from './scheduler.js'
import { readMany, writeMany } from './cache.js'
import { getChanges } from './playState.js'
import { cooldownKey, getNotices, hasDueNotice } from './playCooldown.js'

const redisKey = 'steam-plugin:user-play:'
const interval = cfg => (cfg.enable || cfg.stateChange) && cfg.time
const task = createTask('游玩和状态推送', interval, check)
export const callback = task.callback
let recheckTimer

function needsRecheck (cfg) {
  const time = interval(cfg)
  if (!time || Number(time) <= 1) return false
  return cfg.pushDebounce !== false || cfg.pushFluctuation !== false
}

export function startTimer () {
  task.startTimer()
  if (!needsRecheck(Config.push)) clearTimeout(recheckTimer)
}

// 所有待确认用户共用一次复查，和定时、手动轮询共用执行锁。
function scheduleRecheck (ids, sampledAt) {
  clearTimeout(recheckTimer)
  if (!ids.size || !needsRecheck(Config.push)) return
  // 发图耗时较长时，等本轮释放执行锁后再复查。
  const delay = Math.max(0, sampledAt + 60000 - Date.now())
  recheckTimer = setTimeout(() => callback({ recheck: ids }), delay)
  recheckTimer.unref?.()
}

function parseCache (raw, steamId) {
  if (!raw) return {}
  try {
    const value = JSON.parse(raw)
    if (_.isPlainObject(value)) return value
  } catch { /* 缓存损坏时重新记录 */ }
  logger.warn(`Steam 状态缓存异常，重新记录 ${steamId}`)
  return {}
}

async function check ({ recheck } = {}) {
  const cfg = Config.push
  if (!Config.steam.apiKey.length || (recheck && !needsRecheck(cfg))) return
  const subscriptions = _.groupBy(await db.push.getAll({ play: true, state: true }, cfg.statusFilterGroup), 'steamId')
  const steamIds = Object.keys(subscriptions).filter(id => !recheck || recheck.has(id))
  if (!steamIds.length) return

  const summaries = await utils.steam.getUserSummaries(steamIds)
  // 不把接口漏掉的玩家、缺少状态的响应当成离线，同一轮同一个人只采样一次。
  const players = _.keyBy(summaries.filter(p => p?.steamid && /^[0-6]$/.test(p.personastate)), 'steamid')
  const ids = steamIds.filter(id => players[id])
  const seconds = Number(cfg.pushCooldown) * 60
  const cooldown = Number.isSafeInteger(seconds) && seconds > 0 ? seconds : 0
  const keys = new Set(ids.map(id => redisKey + id))
  if (cooldown) {
    for (const id of ids) {
      for (const target of subscriptions[id]) keys.add(cooldownKey(target))
    }
  }
  const list = [...keys]
  const values = new Map(_.zip(list, await readMany(list)))
  const updates = []
  const pending = new Set()
  const deliveries = new Map()
  const sampledAt = Date.now()
  const now = Math.floor(sampledAt / 1000)
  for (const id of ids) {
    const player = players[id]
    const key = redisKey + id
    const last = parseCache(values.get(key), id)
    const change = getChanges(player, last, now, cfg)
    const next = JSON.stringify(change.state)
    if (next !== values.get(key)) updates.push([key, next])
    if (change.state.pending) {
      pending.add(id)
      continue
    }
    const changed = change.switched || change.changed
    if (!changed && !cooldown) continue

    for (const target of subscriptions[id]) {
      const { groupId, botId } = target
      // 开启冷却后同群的同一账号共享发送记录，分别选取订阅了游玩和上下线的用户。
      const noticeKey = cooldown ? cooldownKey(target) : target
      const delivery = deliveries.get(noticeKey) || {
        botId, groupId, last, change, player, progress: parseCache(values.get(noticeKey), id)
      }
      if (!changed && !hasDueNotice(delivery.progress, now, cooldown)) continue

      const nickname = await utils.bot.getPushUserName(target, player.personaname)
      if (nickname === false) continue
      if (change.events.length) {
        await db.stats.record(target, change.events).catch(error => logger.error('更新 Steam 统计失败', error.message))
      }
      if (!cfg.statusFilterGroup && !utils.bot.checkGroup(groupId).success) continue
      const user = { userId: target.userId, nickname }
      if (target.play) delivery.play ||= user
      if (target.state) delivery.status ||= user
      deliveries.set(noticeKey, delivery)
    }
  }
  await writeMany(updates)
  try {
    await sendNotices(deliveries, cfg, now, cooldown, values)
  } finally {
    scheduleRecheck(pending, sampledAt)
  }
}

async function sendNotices (deliveries, cfg, now, cooldown, values) {
  const groups = new Map()
  for (const delivery of deliveries.values()) {
    const { botId, groupId, player } = delivery
    const notices = getNotices(delivery, cfg, now, cooldown)
    if (!notices.length) continue
    const groupKey = JSON.stringify([botId, groupId])
    if (!groups.has(groupKey)) groups.set(groupKey, { groupId, botId, start: [], end: [], state: [] })
    const group = groups.get(groupKey)
    for (const { type, item, sent } of notices) {
      const user = type === 'state' ? delivery.status : delivery.play
      user.avatar ??= await utils.bot.getUserAvatar(botId, user.userId, groupId)
      const detail = `${user.nickname}(${player.personaname})`
      const game = makeItem(type, item, user.avatar, detail, player)
      group[type].push({ game, sent })
    }
  }
  for (const group of groups.values()) {
    try {
      await sendGroup(group)
    } catch (error) {
      logger.error(`群 ${group.groupId} 游玩和状态推送失败`, error.message)
    }
  }
  // 按实际发送结果保存冷却和待发送内容，稳定状态下无需重复写入。
  if (!cooldown) return
  const saved = []
  for (const [key, { progress }] of deliveries) {
    if (!progress.play && !progress.status) continue
    const next = JSON.stringify(progress)
    if (next !== values.get(key)) saved.push([key, next])
  }
  await writeMany(saved, cooldown + 86400)
}

function makeItem (type, item, avatar, detail, player) {
  const duration = item.duration && utils.formatDuration(item.duration)
  const since = duration ? `距离上次 ${duration}` : ''
  if (type === 'state') {
    return {
      name: detail,
      detail: since,
      desc: `已${utils.steam.getPersonaState(item.state)}`,
      image: avatar || (Config.other.steamAvatar ? player.avatarfull : ''),
      isAvatar: true,
      descBgColor: utils.steam.getStateColor(item.state)
    }
  }
  return {
    name: item.name,
    appid: item.appid,
    detail,
    desc: type === 'start' ? since : (duration ? `时长: ${duration}` : '时长未知'),
    image: utils.steam.getHeaderImgUrlByAppid(item.appid, 'apps', item.header),
    avatar,
    type
  }
}

const titles = { start: '开始玩游戏的群友', end: '结束玩游戏的群友', state: '在线状态改变的群友' }

async function sendGroup (group) {
  const { botId, groupId } = group
  const mode = Number(Config.push.pushMode)
  const types = Object.keys(titles).filter(type => group[type].length)
  if (mode === 2 || mode === 3) {
    const data = types.map(type => ({ title: titles[type], games: group[type].map(i => i.game) }))
    const path = mode === 2 ? 'inventory/index' : 'game/game'
    const img = await Render.render(path, { data })
    if (!img || typeof img === 'string' || await utils.bot.sendGroupMsg(botId, groupId, img) === false) return
    for (const type of types) {
      for (const item of group[type]) item.sent?.()
    }
    return
  }

  for (const type of types) {
    for (const { game, sent } of group[type]) {
      const text = type === 'state'
        ? `[Steam] ${game.name} ${game.desc} \n${game.detail}`
        : `[Steam] ${game.detail} ${type === 'start' ? '正在玩' : '已结束游玩'} ${game.name}\n${game.desc}`
      const msg = [game.image ? segment.image(game.image) : '', text]
      if (await utils.bot.sendGroupMsg(botId, groupId, msg) !== false) sent?.()
    }
  }
}
