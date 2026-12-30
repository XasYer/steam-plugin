import { service } from '../../components/services/registry.js'
import _ from 'lodash'
import moment from 'moment'
import { Render, Config } from '#components'
import { utils } from '#models'
import { createPool } from '../utils/pool.js'
import { displayLimit, gridColumns } from '../layout/grid.js'

export const sendCard = service('push.sendCard', sendCardImpl, { async: true })

// 并发检查库存时限制同时出图数量，避免多张长图占满内存。
const renderPush = createPool(() => 2)

function sendCardImpl ({ botId, groupId }, card, signal) {
  return renderPush(async () => {
    if (signal?.aborted || utils.bot.isGroupMuted(botId, groupId)) return false
    const image = await Render.render('push/index', { card }, { signal })
    if (signal?.aborted) return false
    if (!image || typeof image === 'string') throw new Error('推送图片生成失败')
    return await utils.bot.sendGroupMsg(botId, groupId, image) !== false
  })
}

const gameName = item => item.name || `AppID ${item.appid}`
const duration = seconds => seconds ? utils.formatDuration(seconds) : ''
const clock = time => moment.unix(time).format('HH:mm')

// 仅使用通过订阅开关和冷却检查的事件，避免从全局状态泄露未订阅的动态。
function activity ({ user, items, playTime, onlineTime }) {
  const { start, end, state } = items
  const game = start || end
  const online = state && !!state.state
  const status = state ? (online ? '已在线' : '已离线') : ''
  const time = clock(game ? playTime : onlineTime)
  const row = { users: [{ ...user, online }], online, status, time, names: user.name }
  if (!game) {
    const elapsed = duration(state.duration)
    return {
      ...row, type: 'status', action: status, elapsed,
      sessionStart: online ? onlineTime : onlineTime - (state.duration || 0),
      detail: elapsed ? `${online ? '此前离线' : '本次在线'} ${elapsed}` : 'Steam 好友动态'
    }
  }

  const type = start && end ? 'switch' : start ? 'start' : 'end'
  const elapsed = duration(end?.duration)
  const action = { start: '正在玩', end: '已结束', switch: '切换了游戏' }[type]
  const detail = start ? time + ' 开始' : elapsed ? '本次游玩 ' + elapsed : '游玩时长未知'
  return {
    ...row, type, action, appid: game.appid, title: gameName(game),
    image: utils.steam.getHeaderImgUrlByAppid(game.appid, 'apps', game.header),
    previous: type === 'switch' ? gameName(end) : '',
    elapsed, detail
  }
}

export function * activityPages (actors) {
  const entries = actors.map(actor => ({ actor, row: activity(actor) }))
  if (entries.length === 1) {
    const { row } = entries[0]
    const kind = row.type === 'status' || row.type === 'switch' ? 'compact' : 'hero'
    yield { card: { kind, row }, actors }
    return
  }

  // 同时开始相同游戏时共用封面。保留各自的结束时长和切换前的游戏。
  const starts = _.groupBy(entries.filter(e => e.row.type === 'start'), e => e.row.appid)
  const sorted = [
    ...Object.values(starts).flat(),
    ...entries.filter(e => e.row.type === 'end' || e.row.type === 'switch'),
    ...entries.filter(e => e.row.type === 'status')
  ]
  const pages = _.chunk(sorted, 12)
  const time = moment().format('HH:mm')
  for (const [index, page] of pages.entries()) {
    const rows = []
    const states = []
    for (const { row } of page) {
      const last = rows.at(-1)
      if (row.type === 'status') {
        states.push(row)
      } else if (row.type === 'start' && last?.type === 'start' && row.appid == last.appid && last.users.length < 3) {
        last.users.push(...row.users)
        last.names += '、' + row.names
        last.action = '都在玩'
      } else {
        rows.push(row)
      }
    }
    const count = page.length + ' 人' + (pages.length > 1 ? `   ·   ${index + 1}/${pages.length}` : '')
    yield {
      card: { kind: 'group', rows, states, count, time },
      actors: page.map(e => e.actor)
    }
  }
}

const collections = {
  inventory: { kind: 'inventory', title: '游戏库', label: '新增游戏', icon: 'box' },
  wishlist: { kind: 'wishlist', title: '愿望单', label: '加入愿望单', icon: 'heart' }
}

export function collectionCard (source, name, avatar, games, steamName) {
  // 老调用方只传分类名。扩展可用对象指定标题和样式，未声明样式的分类仍可正常重试。
  let style = source
  if (typeof source === 'string') style = Object.hasOwn(collections, source) ? collections[source] : { kind: source }
  const { kind, title = '游戏动态', label = '新增游戏', icon = 'box' } = style
  const max = displayLimit(Config.other.hiddenLength)
  const visible = games.slice(0, max).map(game => ({
    name: gameName(game), image: game.image, detail: game.detail, desc: game.desc
  }))
  const columns = gridColumns(visible.length)
  const count = '新增 ' + games.length + ' 款' + (games.length > max ? `  ·  已隐藏 ${games.length - max} 款` : '')
  return { kind, name, steamName, avatar, title, label, icon, count, columns, games: visible }
}
