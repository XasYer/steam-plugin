import { service } from '../../components/services/registry.js'

export const getNotices = service('push.getNotices', getNoticesImpl, { sync: true })

// 每个 Bot、群、SteamID 使用独立的发送记录，游玩和上下线分别冷却。
export function cooldownKey ({ botId, groupId, steamId }) {
  return 'steam-plugin:play-cooldown:' + JSON.stringify([botId, groupId, steamId])
}

function cooling (record, now, cooldown) {
  return record.at != null && now - record.at < cooldown
}

export function hasDueNotice (progress, now, cooldown) {
  return [progress.play, progress.status].some(record =>
    record?.pending && (record.pending.bypass || !cooling(record, now, cooldown))
  )
}

// 通知只保存游戏、状态和发生时的时长。发送时重新检查订阅、群昵称和头像。
function getNoticesImpl ({ last, change, progress, play, status }, cfg, now, cooldown) {
  const { state, switched, changed, playTime, onlineTime } = change
  const notices = []
  const enabled = {
    start: play && cfg.enable && cfg.playStart,
    end: play && cfg.enable && cfg.playEnd,
    state: status && cfg.stateChange && (state.state ? cfg.stateOnline : cfg.stateOffline)
  }

  function collect (channel, updated, value, items) {
    if (!cooldown) {
      for (const type of Object.keys(items)) {
        if (!enabled[type]) delete items[type]
      }
      if (Object.keys(items).length) notices.push({ channel, items })
      return
    }
    const record = progress[channel] || {}
    const time = channel === 'play' ? state.playTime : state.onlineTime
    if (updated) {
      const game = state.appid || last.appid
      // A 切到 B 时立即发送。冷却期间先退出 A 再启动 B 也属于换游戏。
      const bypass = channel === 'play' && state.appid && (
        (last.appid && last.appid != state.appid) || (record.game && record.game != state.appid)
      )
      if (!bypass && record.value == value && (cooling(record, now, cooldown) || record.pending)) {
        delete record.pending
        return
      }
      if (bypass && record.pending?.items?.end && !items.end) items.end = record.pending.items.end
      record.pending = { value, items, time, game: channel === 'play' ? game : undefined, bypass: !!bypass }
    }
    const pending = record.pending
    if (!pending) return
    // 关闭了某类推送或冷却期间已回到别的状态时，丢弃旧消息。
    if (pending.value != value || pending.time !== time || !pending.items) {
      delete record.pending
      return
    }
    for (const type of Object.keys(pending.items)) {
      if (!enabled[type]) delete pending.items[type]
    }
    if (!Object.keys(pending.items).length) {
      delete record.pending
      return
    }
    progress[channel] = record
    if (!pending.bypass && cooling(record, now, cooldown)) return
    // 开始与结束合成一张换游戏卡片，整张图发送成功后再确认。
    notices.push({
      channel,
      items: pending.items,
      sent () {
        record.at = Math.floor(Date.now() / 1000)
        record.value = value
        record.game = pending.game
        delete record.pending
      }
    })
  }

  const items = {}
  if (switched && state.appid) items.start = { appid: state.appid, name: state.name, header: state.header, duration: playTime }
  if (switched && last.appid) items.end = { appid: last.appid, name: last.name, header: last.header, duration: playTime }
  if (switched || progress.play?.pending) collect('play', switched, state.appid, items)
  if (changed || progress.status?.pending) {
    collect('status', changed, state.state, { state: { state: state.state, duration: onlineTime } })
  }
  return notices
}
