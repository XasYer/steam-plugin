import { service } from '../../components/services/registry.js'

export const getChanges = service('push.getChanges', getChangesImpl, { sync: true })

// 单位均为秒。只记录同一游戏与离线之间的往返，正常换游戏不计入抖动。
const windowSeconds = 30 * 60
const stableSeconds = 15 * 60
const fluctuationLimit = 3

function elapsed (start, now) {
  const time = Number(start)
  return Number.isSafeInteger(time) && time > 0 && time <= now ? now - time : 0
}

function same (a, b) {
  return (a.appid || 0) == b.appid && (a.state || 0) == b.state
}

function confirmationsNeeded (cfg, last, current, unstable) {
  if (last.appid && current.appid && last.appid != current.appid) return 1
  const count = Number(cfg.pushConfirmCount)
  const normal = cfg.pushDebounce === false ? 1 : (Number.isSafeInteger(count) && count > 0 ? count : 2)
  if (unstable) return Math.max(3, normal)
  const leaving = (last.appid && !current.appid) || (last.state && !current.state)
  return leaving ? normal : 1
}

// 上一次观测可能尚未确认。连续多次采到同一离线状态只算一次切换。
function detectFluctuation (last, current, now) {
  const previous = last.pending || last
  if (last.unstableUntil > now) {
    return { unstableUntil: same(previous, current) ? last.unstableUntil : now + stableSeconds }
  }
  const times = Array.isArray(last.fluctuations)
    ? last.fluctuations.filter(time => time > now - windowSeconds && time <= now)
    : []
  const game = last.fluctuationAppid
  if (current.appid && game && game != current.appid) return {}
  const lost = previous.appid && !current.appid && !current.state
  const back = times.length && !previous.appid && !previous.state && current.appid == game
  if (lost || back) times.push(now)
  if (times.length >= fluctuationLimit) return { unstableUntil: now + stableSeconds }
  return times.length ? { fluctuations: times, fluctuationAppid: lost ? previous.appid : game } : {}
}

// 每个 SteamID 只确认一次。待确认期间保持已确认的游戏、在线状态和两种起始时间。
function getChangesImpl (player, last, now, cfg) {
  const appid = player.gameid && player.gameid !== '0' ? player.gameid : 0
  const online = Number(player.personastate) > 0 ? 1 : 0
  const current = { appid, state: online }
  const switched = (last.appid || 0) != appid
  const changed = (last.state || 0) != online
  const tracking = cfg.pushFluctuation !== false ? detectFluctuation(last, current, now) : {}
  const lastPlay = last.time || last.playTime
  const lastOnline = last.time || last.onlineTime
  let since = now
  if (switched || changed) {
    const required = confirmationsNeeded(cfg, last, current, tracking.unstableUntil)
    const pending = last.pending
    const repeat = pending && same(pending, current) && Number.isSafeInteger(pending.count) && pending.count > 0 &&
      Number.isSafeInteger(pending.since) && pending.since > 0 && pending.since <= now
    const hits = repeat ? pending.count + 1 : 1
    if (repeat) since = pending.since
    if (hits < required) {
      const state = {
        name: last.name, appid: last.appid || 0, state: last.state || 0,
        playTime: lastPlay || 0, onlineTime: lastOnline || 0, header: last.header,
        ...tracking, pending: { ...current, count: hits, since }
      }
      return { state, switched: false, changed: false, events: [] }
    }
  }

  // 以第一次观察到变化的时刻结算，复查和消息冷却时间都不计入时长。
  const playTime = elapsed(lastPlay, since)
  const onlineTime = elapsed(lastOnline, since)
  const state = {
    name: player.gameextrainfo || (switched ? undefined : last.name),
    appid,
    state: online,
    playTime: switched ? since : (lastPlay || (appid ? since : 0)),
    onlineTime: changed ? since : (lastOnline || (online ? since : 0)),
    header: player.header || (switched ? undefined : last.header),
    ...tracking
  }

  const events = []
  if (switched && appid) events.push({ field: 'playTotal', appid, name: state.name })
  if (switched && last.appid && playTime) {
    events.push({ field: 'playTime', appid: last.appid, name: last.name, value: playTime })
  }
  if (changed && online) events.push({ field: 'onlineTotal' })
  if (changed && !online && onlineTime) events.push({ field: 'onlineTime', value: onlineTime })
  return { state, switched, changed, events, playTime, onlineTime }
}
