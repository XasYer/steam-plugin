import _ from 'lodash'
import { db, utils } from '#models'
import { logger, segment } from '#lib'
import { Config, Render } from '#components'
import { createTask } from './scheduler.js'
import { readMany, writeMany } from './cache.js'

const redisKey = 'steam-plugin:user-play:'

export const { startTimer, callback } = createTask('游玩和状态推送', cfg => (cfg.enable || cfg.stateChange) && cfg.time, check)

function elapsed (start, now) {
  const time = Number(start)
  return Number.isSafeInteger(time) && time > 0 && time <= now ? now - time : 0
}

// 时间戳表示最近一次状态变化，与是否发送通知无关。旧缓存缺少起始时间时不补算。
function getChanges (player, last, now) {
  const appid = player.gameid || 0
  const online = Number(player.personastate) > 0 ? 1 : 0
  const switched = (last.appid || 0) != appid
  const changed = (last.state || 0) != online
  const lastPlay = last.time || last.playTime
  const lastOnline = last.time || last.onlineTime
  const playTime = elapsed(lastPlay, now)
  const onlineTime = elapsed(lastOnline, now)
  const state = {
    name: player.gameextrainfo,
    appid,
    state: online,
    playTime: switched ? now : (lastPlay || (appid ? now : 0)),
    onlineTime: changed ? now : (lastOnline || (online ? now : 0)),
    header: player.header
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

async function check () {
  if (!Config.steam.apiKey.length) return
  const cfg = Config.push
  const subscriptions = _.groupBy(await db.push.getAll({ play: true, state: true }, cfg.statusFilterGroup), 'steamId')
  const steamIds = Object.keys(subscriptions)
  if (!steamIds.length) return

  const players = await utils.steam.getUserSummaries(steamIds)
  const cached = await readMany(players.map(p => redisKey + p.steamid))
  const updates = []
  const groups = new Map()
  const now = Math.floor(Date.now() / 1000)
  for (const [index, player] of players.entries()) {
    const targets = subscriptions[player.steamid]
    if (!targets) continue
    let last = {}
    try {
      if (cached[index]) last = JSON.parse(cached[index]) || {}
    } catch {
      logger.warn(`Steam 状态缓存异常，重新记录 ${player.steamid}`)
    }
    const { state, switched, changed, events, playTime, onlineTime } = getChanges(player, last, now)
    const next = JSON.stringify(state)
    if (next !== cached[index]) updates.push([redisKey + player.steamid, next])
    if (!switched && !changed) continue

    for (const target of targets) {
      const { groupId, botId } = target
      const nickname = await utils.bot.getPushUserName(target, player.personaname)
      if (nickname === false) continue
      if (events.length) {
        await db.stats.record(target, events).catch(error => logger.error('更新 Steam 统计失败', error.message))
      }
      if (!cfg.statusFilterGroup && !utils.bot.checkGroup(groupId).success) continue
      const play = switched && cfg.enable && target.play
      const start = play && state.appid && cfg.playStart
      const end = play && last.appid && cfg.playEnd
      const status = changed && cfg.stateChange && target.state && (state.state ? cfg.stateOnline : cfg.stateOffline)
      if (!start && !end && !status) continue

      const key = JSON.stringify([botId, groupId])
      if (!groups.has(key)) groups.set(key, { groupId, botId, start: [], end: [], state: [] })
      const group = groups.get(key)
      const avatar = await utils.bot.getUserAvatar(botId, target.userId, groupId)
      const detail = `${nickname}(${player.personaname})`
      if (start) {
        group.start.push({
          name: state.name,
          appid: state.appid,
          detail,
          desc: playTime ? `距离上次 ${utils.formatDuration(playTime)}` : '',
          image: utils.steam.getHeaderImgUrlByAppid(state.appid, 'apps', state.header),
          avatar,
          type: 'start'
        })
      }
      if (end) {
        group.end.push({
          name: last.name,
          appid: last.appid,
          detail,
          desc: playTime ? `时长: ${utils.formatDuration(playTime)}` : '时长未知',
          image: utils.steam.getHeaderImgUrlByAppid(last.appid, 'apps', last.header),
          avatar,
          type: 'end'
        })
      }
      if (status) {
        group.state.push({
          name: detail,
          detail: onlineTime ? `距离上次 ${utils.formatDuration(onlineTime)}` : '',
          desc: `已${utils.steam.getPersonaState(state.state)}`,
          image: avatar || (Config.other.steamAvatar ? player.avatarfull : ''),
          isAvatar: true,
          descBgColor: utils.steam.getStateColor(state.state)
        })
      }
    }
  }
  await writeMany(updates)
  for (const group of groups.values()) {
    try {
      await sendGroup(group)
    } catch (error) {
      logger.error(`群 ${group.groupId} 游玩和状态推送失败`, error.message)
    }
  }
}

async function sendGroup (i) {
  const { botId, groupId: gid } = i
  const data = []
  const isImg = [2, 3].includes(Number(Config.push.pushMode))
  if (i.start.length) {
    if (isImg) {
      data.push({
        title: '开始玩游戏的群友',
        games: i.start
      })
    } else {
      data.push(...i.start.map(item => [segment.image(item.image), `[Steam] ${item.detail} 正在玩 ${item.name}\n${item.desc}`]))
    }
  }
  if (i.end.length) {
    if (isImg) {
      data.push({
        title: '结束玩游戏的群友',
        games: i.end
      })
    } else {
      data.push(...i.end.map(item => [segment.image(item.image), `[Steam] ${item.detail} 已结束游玩 ${item.name}\n${item.desc}`]))
    }
  }
  if (i.state.length) {
    if (isImg) {
      data.push({
        title: '在线状态改变的群友',
        games: i.state
      })
    } else {
      data.push(...i.state.map(item => [
        item.image ? segment.image(item.image) : '',
        `[Steam] ${item.name} ${item.desc} \n${item.detail}`
      ]))
    }
  }
  if (!data.length) {
    return
  }
  if (isImg) {
    const path = Number(Config.push.pushMode) === 2 ? 'inventory/index' : 'game/game'
    const img = await Render.render(path, { data })
    if (img && typeof img !== 'string') {
      await utils.bot.sendGroupMsg(botId, gid, img)
    }
  } else {
    for (const msg of data) {
      await utils.bot.sendGroupMsg(botId, gid, msg)
    }
  }
}
