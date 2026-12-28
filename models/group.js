import _ from 'lodash'
import moment from 'moment'
import { Config } from '#components'
import { utils } from '#models'

const states = {
  playing: { label: '游戏中', color: '#17b981', ink: '#047255', bg: '#d3f7e8' },
  online: { label: '在线', color: '#218df3', ink: '#1063b8', bg: '#dbeefe', light: '#68cfff' },
  away: { label: '离开', color: '#efa333', ink: '#925510', bg: '#ffedcd', light: '#ffc672' },
  other: { label: '其他', color: '#9676dc', ink: '#6d4aba', bg: '#efe8ff', light: '#cab6ff' },
  offline: { label: '离线', color: '#8998b2', ink: '#586783', bg: '#e4eaf3', light: '#a1abc6' }
}

function lastSeen (value, now) {
  const time = Number(value)
  if (!Number.isSafeInteger(time) || time <= 0 || time > now.unix()) return ''
  const last = moment.unix(time)
  const minutes = now.diff(last, 'minutes')
  if (!minutes) return '刚刚'
  if (minutes < 60) return minutes + ' 分钟前'
  if (now.isSame(last, 'day')) return now.diff(last, 'hours') + ' 小时前'
  if (now.clone().subtract(1, 'day').isSame(last, 'day')) return last.format('昨天 HH:mm')
  return last.format(now.isSame(last, 'year') ? 'MM-DD HH:mm' : 'YYYY-MM-DD')
}

function getState (player) {
  if (player.gameid && player.gameid !== '0') return 'playing'
  switch (String(player.personastate)) {
    case '1': return 'online'
    case '3':
    case '4': return 'away'
    case '0': return 'offline'
    default: return 'other'
  }
}

// 同一次查询只读取一次群昵称和头像，查询失败不会触发退群清理。
function memberLookup (event, all) {
  const cache = new Map()
  return function lookup (userId) {
    if (all || !userId || userId == '0') return []
    if (!cache.has(userId)) {
      cache.set(userId, Promise.all([
        utils.bot.getUserName(event.self_id, userId, event.group_id),
        utils.bot.getUserAvatar(event.self_id, userId, event.group_id)
      ]))
    }
    return cache.get(userId)
  }
}

function collectAccounts (subscriptions, groupId) {
  // 同一账号可能在多个群订阅，优先使用本群的有效绑定。
  function priority (item) {
    if (!item.userId || item.userId == '0') return 0
    return item.groupId == groupId ? 2 : 1
  }
  const accounts = new Map()
  for (const item of subscriptions) {
    if (!item.steamId) continue
    const id = String(item.steamId)
    const prev = accounts.get(id)
    if (!prev || priority(item) > priority(prev)) accounts.set(id, item)
  }
  return accounts
}

export async function groupSnapshot (event, subscriptions, playing, all) {
  const accounts = collectAccounts(subscriptions, event.group_id)
  const chunks = _.chunk([...accounts.keys()], 100)
  const batches = await utils.request.mapConcurrent(chunks, utils.request.getApiConcurrency(), ids => utils.steam.getUserSummaries(ids))
  const players = batches.flat()
  const now = moment()
  const games = new Map()
  const groups = Object.fromEntries(Object.keys(states).map(key => [key, []]))
  for (const player of players) {
    const id = String(player.steamid)
    if (!accounts.has(id)) continue
    const { userId } = accounts.get(id)
    accounts.delete(id)
    const state = getState(player)
    const user = {
      userId, state, tone: states[state],
      name: id,
      steamName: player.personaname?.trim() || '',
      avatar: Config.other.steamAvatar ? player.avatarfull || player.avatarmedium : '',
      last: state === 'offline' ? lastSeen(player.lastlogoff, now) : ''
    }
    if (state === 'playing') {
      const appid = String(player.gameid)
      if (!games.has(appid)) {
        games.set(appid, {
          appid, name: player.gameextrainfo || 'AppID ' + appid,
          image: utils.steam.getHeaderImgUrlByAppid(appid, 'apps', player.header || undefined),
          count: 0
        })
      }
      user.game = games.get(appid)
      user.game.count++
    }
    groups[state].push(user)
  }

  const stats = Object.entries(groups).filter(([, list]) => list.length).map(([key, list]) => ({
    key, tone: states[key], count: list.length
  }))
  // 请求分批，展示不分页。同一游戏的所有群友始终在同一张卡片中。
  const ranked = _.orderBy([...games.values()], 'count', 'desc')
  const byGame = _.groupBy(groups.playing, user => user.game.appid)
  groups.playing = ranked.flatMap((game, index) => {
    game.rank = index
    return byGame[game.appid]
  })
  const members = Object.values(groups).flat()
  if (!members.length) return
  const lookup = memberLookup(event, all)
  const queue = members.values()
  async function worker () {
    for (const user of queue) {
      const [name, avatar] = await lookup(user.userId)
      user.name = (name && String(name).trim()) || user.steamName || user.name
      user.showSteam = !!user.steamName && user.name !== user.steamName
      user.avatar = avatar || user.avatar || ''
      delete user.userId
    }
  }
  await Promise.all(Array.from({ length: Math.min(members.length, 8) }, worker))
  return {
    playing, members, stats, total: members.length, active: groups.playing.length,
    gameCount: games.size, time: now.format('HH:mm')
  }
}
