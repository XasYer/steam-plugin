import { fileURLToPath } from 'node:url'
import { banner, dark, footer, frame, page, paper } from './manual.js'
import { portrait, nickname } from './group.js'
import { cover, coverTitle, gamePage, gameFooter, priceRow } from './covers.js'

// 通知只用一行标题，给头像、封面和本次动态留出空间。
function notice (key, title, detail, width) {
  const { p } = page('push-' + key, width)
  const end = banner(p, 78)
  p.icon('steam', 32, 20, 38, dark, '#ffda72')
  const x = 98 + title.length * 32
  p.text(title, 86, 39, x - 86, 32, dark, true)
  p.rect(x + 6, 26, 2, 26, '#916035')
  p.text(detail, x + 27, 40, end - x - 27, 22, dark, true, 'left', 16)
  return p
}

function status (p, row, tone, x, cy, width = 115) {
  const { status, online } = row
  if (!status) return
  const { color, bg } = tone
  const size = width >= 110 ? 22 : 18
  const h = size + 18
  p.rect(x, cy - h / 2, width, h, bg, 13, true)
  p.icon(online ? 'online' : 'offline', x + 10, cy - size / 2, size, color)
  p.text(status, x + size + 14, cy, width - size - 22, size, color, true, 'center', 15)
}

function presence (row, layout) {
  const { width, height, presence: theme } = layout
  const p = notice('presence', '好友动态', row.time, width)
  const user = row.users[0]
  const scene = fileURLToPath(new URL('../../resources/push/scenes/' + theme.image, import.meta.url)).replaceAll('\\', '/')
  frame(p, paper, 32, 102, width - 64, 154, theme.bg)
  p.image(scene, width - 387, 104, 353, 150, 13, { pixel: true })
  portrait(p, { ...user, tone: theme }, 57, 132, 94)
  const y = 179 - (user.steamName ? 19 : 0) - (row.elapsed ? 20 : 0)
  const w = Math.min(166, Array.from(row.names).length * 32 + 4)
  p.text(row.names, 176, y, w, 31, paper.ink, true, 'left', 19)
  status(p, row, row.online ? layout.status.online : layout.status.offline, 188 + w, y)
  p.text(user.steamName, 176, y + 39, 300, 21, paper.sub, false, 'left', 16)
  if (row.elapsed) {
    const cy = user.steamName ? 218 : 201
    p.icon('clock', 176, cy - 11, 22, paper.sub)
    p.text(row.detail, 207, cy, 287, theme.durationSize, paper.ink, true, 'left', 16)
  }
  return footer(p, paper, height - 41, '好友动态　·　上下线通知')
}

// 只给确实订阅了状态变化的玩家画圆点。单独的游玩事件不推断上下线状态。
function player (p, user, tone, x, y, size) {
  if (user.online != null) return portrait(p, { ...user, tone }, x, y, size)
  p.rect(x - 2, y - 2, size + 4, size + 4, dark, size / 2 + 2)
  p.image(user.avatar, x, y, size, size, size / 2)
}

function action (p, row, x, cy, size) {
  const [icon, color] = {
    start: ['playing', paper.keys[0]], end: ['check', paper.keys[3]], switch: ['shuffle', paper.keys[1]]
  }[row.type]
  p.icon(icon, x, cy - size / 2 - 1, size + 2, color)
  p.text(row.action, x + size + 12, cy, row.action.length * size + 8, size, color, true)
}

function activity (row, layout) {
  const { width, height } = layout
  const { p } = page('push-' + row.type, width)
  const end = banner(p, 96)
  const user = row.users[0]
  const tone = row.online ? layout.status.online : layout.status.offline
  player(p, user, tone, 34, 17, 62)
  nickname(p, { ...user, showSteam: true }, 116, 47, end - 116 - (row.status ? 154 : 0), 26)
  status(p, row, tone, end - 138, 48, 124)
  cover(p, row, 32, 122, width - 64, 184, 414)
  action(p, row, 57, 163, 24)
  p.text(row.title, 56, 216, 335, 37, paper.ink, true, 'left', 20)
  const switched = row.type === 'switch'
  p.icon(switched ? 'playing' : 'clock', 57, 255, 23, paper.sub)
  p.text(switched ? '上一款　' + row.previous : row.detail, 92, 267, 298, 21, paper.sub, true, 'left', 16)
  const label = { start: '开始游戏', end: '结束游戏', switch: '切换游戏' }[row.type]
  return footer(p, paper, height - 41, '游玩动态　·　' + label)
}

// 同时开始同一款游戏的玩家共用封面，每个头像都与自己的两个昵称对齐。
function groupGame (p, row, y, layout) {
  const h = layout.gameStep - 18
  frame(p, paper, 32, y, p.width - 64, h)
  p.image(row.image, 478, y + 10, 310, h - 20, 10)
  const n = row.users.length
  const step = 414 / n
  const size = n === 3 ? 40 : 50
  for (const [i, user] of row.users.entries()) {
    const left = 52 + step * i
    const tone = user.online ? layout.status.online : layout.status.offline
    player(p, user, tone, left, y + 42 - size / 2, size)
    const inset = size + (n === 3 ? 11 : 15)
    const w = step - inset - (n === 1 && row.status ? 114 : 10)
    nickname(p, { ...user, showSteam: true }, left + inset, y + 42, w, n === 1 ? 23 : n === 2 ? 20 : 17)
    if (n === 1) status(p, row, tone, 361, y + 42, 98)
  }
  p.rect(52, y + 81, 406, 1, paper.line)
  const cy = y + (row.type === 'start' ? 118 : 105)
  action(p, row, 52, cy, 19)
  const x = 97 + row.action.length * 19
  p.text(row.title, x, cy, 462 - x, 26, paper.ink, true, 'left', 16)
  if (row.type !== 'start') {
    const detail = row.previous ? '上一款　' + row.previous : row.detail
    p.text(detail, 52, y + 135, 410, 18, paper.sub, false, 'left', 14)
  }
}

function groupState (p, row, x, y, w, layout) {
  const h = layout.stateStep - 18
  const tone = row.online ? layout.status.online : layout.status.offline
  const user = row.users[0]
  frame(p, paper, x, y, w, h)
  portrait(p, { ...user, tone }, x + 18, y + 31, 56)
  const wide = w > 400
  const cy = y + (wide || !row.elapsed ? 59 : 42)
  nickname(p, { ...user, showSteam: true }, x + 90, cy, wide ? 246 : w - 215, 22)
  status(p, row, tone, x + w - 115, cy, 98)
  if (row.elapsed) {
    p.text(row.detail, x + (wide ? 343 : 90), y + (wide ? 59 : 89),
      wide ? 289 : w - 103, wide ? 20 : 18, paper.sub, true, wide ? 'right' : 'left', 14)
  }
}

function groupActivity (card, layout) {
  const p = notice('group', '群友动态', card.count + '　·　' + card.time, layout.width)
  let y = 102
  for (const row of card.rows) {
    groupGame(p, row, y, layout)
    y += layout.gameStep
  }
  const half = (layout.width - 82) / 2
  for (const [i, row] of card.states.entries()) {
    const alone = i % 2 === 0 && i === card.states.length - 1
    groupState(p, row, 32 + (i % 2) * (half + 18), y + Math.floor(i / 2) * layout.stateStep,
      alone ? layout.width - 64 : half, layout)
  }
  const note = !card.rows.length ? '上下线' : card.states.length ? '游玩与上下线' : '游玩'
  return footer(p, paper, layout.height - 41, '群友动态　·　' + note + '通知')
}

// 家庭库存需要同时显示来源和时间，愿望单仅显示加入时间。
function collectionDetails (p, game, family, x, y, w, size) {
  const color = family ? paper.keys[0] : paper.keys[3]
  const line = (icon, value, cy) => {
    if (!value) return
    p.icon(icon, x, cy - size / 2, size, color)
    p.text(value, x + size + 8, cy, w - size - 8, size, paper.sub, true, 'left', 14)
  }
  if (family) line('user', game.desc, y)
  line('clock', family ? game.detail : game.desc, family ? y + 29 : y)
}

function collection (card, layout) {
  const { kind, title, count, columns } = card
  const { rows, width, coverWidth: w, coverHeight: h, rowHeight } = layout
  const p = gamePage('push-' + kind, title, count, width, card)
  const family = kind === 'family'
  const [icon, label, color] = {
    inventory: ['box', '新增游戏', paper.keys[1]],
    family: ['home', '新增共享游戏', paper.keys[0]],
    wishlist: ['heart', '加入愿望单', paper.keys[3]]
  }[kind]
  for (const [i, games] of rows.entries()) {
    const y = 151 + i * rowHeight
    if (columns === 1) {
      const [game] = games
      cover(p, game, 32, y, width - 64, h, w)
      const top = y + (family ? 32 : kind === 'inventory' ? 68 : 45)
      p.icon(icon, 56, top - 13, 26, color)
      p.text(label, 94, top, 280, 23, color, true)
      p.text(game.name, 56, top + 52, 336, 35, paper.ink, true, 'left', 17)
      collectionDetails(p, game, family, 56, top + 101, 335, 20)
      continue
    }
    let x = (width - games.length * (w + 18) + 18) / 2
    for (const game of games) {
      cover(p, game, x, y, w, rowHeight - 18, h, 'top')
      coverTitle(p, game.name, x, y + h, w)
      collectionDetails(p, game, family, x + 15, y + h + 68, w - 30, 18)
      x += w + 18
    }
  }
  return gameFooter(p, layout.height - 85, title + '　·　新增提醒')
}

function sale (card, layout) {
  const p = notice('sale', '降价提醒', card.games.length + ' 款游戏', layout.width)
  for (const [i, game] of card.games.entries()) {
    const y = 102 + i * layout.rowHeight
    const { original, current, discount } = game.price
    cover(p, game, 32, y, layout.width - 64, layout.rowHeight - 18, 414)
    const top = y + (game.desc ? 43 : 61)
    p.text(game.name || 'AppID ' + game.appid, 56, top, 337, 30, paper.ink, true, 'left', 17)
    priceRow(p, { hero: true, original, current, discount: '−' + discount + '%' }, 56, top + 56, 335)
    if (game.desc) {
      p.icon('clock', 56, y + 133, 22, paper.keys[3])
      p.text(game.desc, 87, y + 144, 303, 19, paper.keys[3], true, 'left', 14)
    }
  }
  return gameFooter(p, layout.height - 85, '降价提醒　·　价格以 Steam 商店为准')
}

export function pushSheet ({ card, layout }) {
  if (layout.presence) return presence(card.row, layout)
  if (card.row) return activity(card.row, layout)
  if (card.kind === 'group') return groupActivity(card, layout)
  if (card.kind === 'sale') return sale(card, layout)
  return collection(card, layout)
}
