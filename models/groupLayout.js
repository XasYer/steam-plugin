import _ from 'lodash'
import { gridColumns, gridRows } from './gridColumns.js'

const themes = [
  { accent: '#b0ec8b', bg: '#163431' },
  { accent: '#ffce8c', bg: '#402b2b' },
  { accent: '#9ce9fb', bg: '#1c3246' },
  { accent: '#ffe291', bg: '#343526' }
]

// 游戏卡片和密集名单保持各行等宽，末行居中。宽松名单按行均分剩余空间。
function gridRow (remaining, columns, gap = 0) {
  const rows = Math.ceil(remaining / columns)
  const count = columns >= 5 && rows > 2 ? columns : Math.ceil(remaining / rows)
  const slots = gap > 0 || columns >= 5 ? columns : count
  const width = (856 + gap) / slots - gap
  return { count, width, offset: (slots - count) * (width + gap) / 2 }
}

// 单人游戏使用紧凑封面墙。
function compactCards (games, top, cards) {
  const gap = 16
  const columns = gridColumns(games.length)
  while (games.length) {
    const { count, width, offset } = gridRow(games.length, columns, gap)
    const coverHeight = Math.round(width * 215 / 460)
    const height = coverHeight + 91
    for (const [i, game] of games.splice(0, count).entries()) {
      const titleSize = columns === 6 ? 16 : columns === 5 ? 18 : count < 4 ? 24 : Array.from(game.name).length > 8 ? 18 : 21
      const inset = columns === 6 ? 9 : 14
      cards.push({
        ...game, compact: true, width, height, top, left: 32 + offset + i * (width + gap),
        coverHeight, titleSize,
        players: [{ user: game.players[0], left: inset, top: coverHeight + 41, width: width - 2 * inset + 3 }]
      })
    }
    top += height + gap
  }
  return top
}

function memberGrid (users, columns, rowHeight) {
  const rows = Math.ceil(users.length / columns)
  // 行尾可以扩宽，头像、字号和昵称位置在同一分区内保持一致。
  const compact = columns >= 3
  const dense = columns >= 4
  const cells = []
  for (let row = 0; row < rows; row++) {
    const { count, width, offset } = gridRow(users.length - cells.length, columns)
    for (let col = 0; col < count; col++) {
      const user = users[cells.length]
      const stacked = columns === 6 || (columns === 5 && !!user.game)
      cells.push({
        user, left: offset + col * width, top: row * rowHeight, width, split: col > 0,
        compact, dense, stacked,
        coverWidth: stacked ? width - 20 : compact ? width - (dense ? 76 : 92) : count === 1 ? 320 : 151
      })
    }
  }
  return { cells, columns, rowHeight, height: rows * rowHeight }
}

function gameLayout (members) {
  // 保留按人数排好的顺序，不让数字 AppID 改变分组顺序。
  const games = new Map()
  const others = []
  for (const user of members) {
    if (!user.game) {
      others.push(user)
      continue
    }
    const { appid } = user.game
    if (!games.has(appid)) games.set(appid, { ...user.game, players: [], ...themes[user.game.rank % themes.length] })
    games.get(appid).players.push(user)
  }
  const cards = []
  let top = 188
  // 多人同玩的游戏保留大卡，单人游戏按剩余款数选择列数。
  const [pending, singles] = _.partition([...games.values()], game => games.size <= 6 || game.count > 1)
  if (singles.length === 1) pending.push(singles.pop())
  while (pending.length) {
    // 大卡左侧预留了三个头像位，短名单尽量放在同一行。
    const perRow = Math.max(3, gridColumns(pending[0].players.length))
    const first = Math.ceil(pending[0].players.length / perRow)
    const second = pending[1] ? Math.ceil(pending[1].players.length / perRow) : 0
    const wide = perRow > 3 || !second || Math.abs(first - second) >= 2
    const lines = wide ? first : Math.max(first, second)
    const roster = wide && lines > 2
    const row = pending.splice(0, wide ? 1 : 2)
    const height = roster ? 186 + lines * 62 : wide ? 248 : 286 + (lines - 1) * 62
    for (const [column, game] of row.entries()) {
      const count = game.players.length
      const label = count + '人'
      const players = []
      for (const [i, line] of gridRows(game.players, perRow).entries()) {
        const width = roster ? 810 / perRow : (wide ? 399 : 389) / line.length
        const offset = roster ? (perRow - line.length) * width / 2 : 0
        for (const [j, user] of line.entries()) {
          players.push({
            user, width, left: (wide ? 28 : 17) + offset + j * width,
            top: roster ? 180 + i * 62 : wide ? (count <= 3 ? 149 : 127) + i * 58 : 218 + i * 62
          })
        }
      }
      cards.push({
        ...game, players, label, wide, roster, top, height, left: 32 + column * 439, width: wide ? 856 : 417,
        badgeWidth: Math.max(78, 48 + label.length * 15)
      })
    }
    top += height + 22
  }
  top = compactCards(singles, top, cards)
  const columns = gridColumns(others.length)
  const idle = memberGrid(others, columns, columns >= 5 ? 90 : 98)
  const height = top + (others.length ? 84 + idle.height : 0) + 12
  return { cards, idle, top, height, countWidth: Math.max(46, String(others.length).length * 14 + 20) }
}

function statusLayout ({ members, stats }) {
  // 只有一种状态时，分区标题已包含人数，省去重复的统计栏。
  const showStats = stats.length > 1
  let top = showStats ? 294 : 185
  const sections = []
  for (const keys of [['playing'], ['online', 'away', 'other'], ['offline']]) {
    const users = members.filter(user => keys.includes(user.state))
    if (!users.length) continue
    const labels = _.uniq(users.map(user => user.tone.label))
    const title = { playing: '正在玩', offline: '已离线' }[keys[0]] || (labels.length === 3 ? '在线、离开与其他' : labels.join('与'))
    const columns = members.length <= 4 ? 1 : gridColumns(users.length)
    const stacked = columns === 6 || (columns === 5 && keys[0] === 'playing')
    const grid = memberGrid(users, columns, stacked ? 106 : columns === 3 ? 88 : 94)
    sections.push({ ...grid, title, top })
    top += grid.height + 97
  }
  return {
    sections, height: top + 21, showStats,
    dense: stats.length > 4 || (stats.length === 4 && stats.some(item => item.count >= 10)) ||
      (stats.length === 3 && stats.some(item => item.count >= 1000))
  }
}

// 每榜第一名单独展示。游戏封面末行居中，群友名单各行均分整行，避免留下孤立的一格。
function statsLayout (boards) {
  let top = 180
  const sections = boards.map(({ rows, isGame, ...board }) => {
    const [first, ...rest] = rows
    const leadHeight = isGame ? 157 : 114
    const cells = [{ ...first, left: 0, top: 69, width: 856, height: leadHeight }]
    const columns = Math.min(3, rest.length || 1)
    const gap = isGame ? 13 : 0
    const start = 69 + leadHeight + (rest.length ? 13 : 0)
    const width = (856 + gap) / Math.max(2, columns) - gap
    const height = isGame ? (columns < 3 ? 185 : 147) : 91
    let bottom = start
    for (const line of gridRows(rest, columns)) {
      const w = isGame ? width : 856 / line.length
      const offset = (856 + gap - line.length * (w + gap)) / 2
      for (const [i, entry] of line.entries()) {
        cells.push({
          ...entry, left: offset + i * (w + gap), top: bottom, width: w, height,
          split: i > 0, rule: bottom > start
        })
      }
      bottom += height + gap
    }
    if (rest.length) bottom -= gap
    const section = { ...board, top, isGame, cells, start, panel: isGame ? 0 : bottom - start }
    top += bottom
    return section
  })
  return { sections, height: top + 94 }
}

// 两种引擎共用卡片位置、分组及画布尺寸。限制超长图的总像素数。
export function groupLayout (page, renderScale) {
  const layout = page.boards ? statsLayout(page.boards) : page.playing ? gameLayout(page.members) : statusLayout(page)
  const night = page.boards ? page.night : page.playing
  const width = 920
  const scale = Math.min(2, Math.max(0.5, Number(renderScale) / 100 || 1),
    15500 / layout.height, Math.sqrt(16000000 / (width * layout.height)))
  return {
    ...layout, width, scale, night, banner: night ? 'night.png' : 'day.png',
    title: page.boards ? '群友统计' : page.playing ? '群友在玩什么' : '群友状态'
  }
}
