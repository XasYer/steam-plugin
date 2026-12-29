import _ from 'lodash'
import { gridColumns, gridRows } from './grid.js'
import { imageScale } from './scale.js'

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
  const inset = columns === 6 ? 9 : 14
  let index = 0
  while (index < games.length) {
    const { count, width, offset } = gridRow(games.length - index, columns, gap)
    const coverHeight = Math.round(width * 215 / 460)
    const height = coverHeight + 102
    for (let i = 0; i < count; i++) {
      const game = games[index++]
      const titleSize = columns === 6 ? 16 : columns === 5 ? 18 : count < 4 ? 24 : Array.from(game.name).length > 8 ? 18 : 21
      cards.push({
        ...game, compact: true, width, height, top, left: 32 + offset + i * (width + gap),
        coverHeight, titleSize,
        players: [{ user: game.players[0], left: inset, top: coverHeight + 51, width: width - 2 * inset + 3 }]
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
      cells.push({
        user, left: offset + col * width, top: row * rowHeight, width, split: col > 0,
        compact, dense, stacked: dense,
        coverWidth: dense ? width - 20 : compact ? width - 92 : count === 1 ? 320 : 151
      })
    }
  }
  return { cells, columns, rowHeight, height: rows * rowHeight }
}

// 宽卡各行按相同列宽居中，窄卡每行平分可用空间。
function placePlayers (users, perRow, wide, headHeight) {
  const players = []
  for (const [i, line] of gridRows(users, perRow).entries()) {
    const slots = wide ? Math.min(users.length, perRow) : line.length
    const width = (wide ? 812 : 386) / slots
    const offset = (slots - line.length) * width / 2
    for (const [j, user] of line.entries()) {
      players.push({
        user, width, left: (wide ? 22 : 16) + offset + j * width,
        top: headHeight + 15 + i * 62
      })
    }
  }
  return players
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
    if (!games.has(appid)) games.set(appid, { ...user.game, players: [] })
    games.get(appid).players.push(user)
  }
  const cards = []
  let top = 151
  // 多人同玩的游戏保留大卡，单人游戏按剩余款数选择列数。
  const [pending, singles] = _.partition([...games.values()], game => games.size <= 6 || game.count > 1)
  if (singles.length === 1) pending.push(singles.pop())
  let index = 0
  while (index < pending.length) {
    // 两款游戏所需行数接近时才并排，避免小卡下方大面积留白。
    const count = pending[index].players.length
    const perRow = Math.max(3, gridColumns(count))
    const first = Math.ceil(count / perRow)
    const second = Math.ceil((pending[index + 1]?.players.length || 0) / perRow)
    const wide = perRow > 3 || !second || Math.abs(first - second) >= 2
    const lines = wide ? first : Math.max(first, second)
    const headHeight = wide ? 174 : 204
    const columns = wide ? 1 : 2
    const height = headHeight + lines * 62 + 14
    for (let column = 0; column < columns; column++) {
      const game = pending[index++]
      const label = game.players.length + '人'
      const players = placePlayers(game.players, perRow, wide, headHeight)
      cards.push({
        ...game, players, label, wide, headHeight, top, height, left: 32 + column * 439, width: wide ? 856 : 417,
        badgeWidth: Math.max(78, 48 + label.length * 15)
      })
    }
    top += height + 22
  }
  if (cards.length) top -= 22
  if (singles.length) top = compactCards(singles, top + (cards.length ? 20 : 0), cards) - 16
  if (!cards.length) top = 132
  const columns = gridColumns(others.length)
  const idle = memberGrid(others, columns, columns >= 5 ? 90 : 98)
  const height = top + (others.length ? 85 + idle.height : 0) + 85
  return { cards, idle, top, height }
}

function statusLayout ({ members, stats }) {
  // 只有一种状态时，分区标题已包含人数，省去重复的统计栏。
  const showStats = stats.length > 1
  let top = showStats ? 239 : 132
  const sections = []
  for (const keys of [['playing'], ['online', 'away', 'other'], ['offline']]) {
    const users = members.filter(user => keys.includes(user.state))
    if (!users.length) continue
    const labels = _.uniq(users.map(user => user.tone.label))
    const title = { playing: '正在玩', offline: '已离线' }[keys[0]] || (labels.length === 3 ? '在线、离开与其他' : labels.join('与'))
    const columns = members.length <= 4 ? 1 : gridColumns(users.length)
    const stacked = columns >= 4
    const grid = memberGrid(users, columns, stacked ? 106 : columns === 3 ? 88 : 94)
    sections.push({ ...grid, title, top })
    top += grid.height + 85
  }
  return {
    sections, height: top + 85, showStats,
    dense: stats.length > 4 || (stats.length === 4 && stats.some(item => item.count >= 10)) ||
      (stats.length === 3 && stats.some(item => item.count >= 1000))
  }
}

// 每榜第一名单独展示。游戏封面末行居中，群友名单各行均分整行，避免留下孤立的一格。
function statsLayout (boards) {
  let top = 132
  const sections = boards.map(({ rows, isGame, ...board }) => {
    const [first, ...rest] = rows
    const leadHeight = isGame ? 157 : 114
    const cells = [{ ...first, left: 0, top: 85, width: 856, height: leadHeight }]
    const columns = Math.min(3, rest.length || 1)
    const gap = isGame ? 13 : 0
    const start = 85 + leadHeight + (rest.length ? 13 : 0)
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
  return { sections, height: top + 85 }
}

// 两种引擎共用卡片位置、分组及画布尺寸。限制超长图的总像素数。
export function groupLayout (page, renderScale) {
  const layout = page.boards ? statsLayout(page.boards) : page.playing ? gameLayout(page.members) : statusLayout(page)
  const width = 920
  const scale = imageScale(width, layout.height, renderScale)
  return {
    ...layout, width, scale,
    title: page.boards ? '群友统计' : page.playing ? '群友在玩什么' : '群友状态'
  }
}
