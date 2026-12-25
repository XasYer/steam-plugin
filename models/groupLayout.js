import _ from 'lodash'

const themes = [
  { accent: '#b0ec8b', bg: '#163431' },
  { accent: '#ffce8c', bg: '#402b2b' },
  { accent: '#9ce9fb', bg: '#1c3246' },
  { accent: '#ffe291', bg: '#343526' }
]

// 单人游戏使用紧凑封面墙，各行的卡片数最多相差一张。
function compactCards (games, columns, top, cards) {
  const gap = 16
  while (games.length) {
    const rows = Math.ceil(games.length / columns)
    const count = Math.ceil(games.length / rows)
    const width = (856 + gap) / count - gap
    const coverHeight = Math.min(154, Math.round(width * 215 / 460))
    const height = coverHeight + 91
    for (const [i, game] of games.splice(0, count).entries()) {
      const titleSize = count < 4 ? 24 : Array.from(game.name).length > 8 ? 18 : 21
      cards.push({
        ...game, compact: true, width, height, top, left: 32 + i * (width + gap),
        coverHeight, titleSize,
        players: [{ user: game.players[0], left: 14, top: coverHeight + 41, width: width - 25 }]
      })
    }
    top += height + gap
  }
  return top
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
  // 只看当前页的款数。跨页游戏按总人数保留大卡和人数标记。
  const columns = games.size <= 6 ? 2 : games.size <= 12 ? 3 : 4
  const [pending, singles] = _.partition([...games.values()], game => columns === 2 || game.count > 1)
  if (singles.length === 1) pending.push(singles.pop())
  while (pending.length) {
    // 跨页时上一款游戏剩下的玩家可能更少，两列按本页较长的名单计算高度。
    const first = Math.ceil(pending[0].players.length / 3)
    const second = pending[1] ? Math.ceil(pending[1].players.length / 3) : 0
    const wide = !second || Math.abs(first - second) >= 2
    const lines = wide ? first : Math.max(first, second)
    const roster = wide && lines > 2
    const row = pending.splice(0, wide ? 1 : 2)
    const height = roster ? 186 + lines * 62 : wide ? 248 : 286 + (lines - 1) * 62
    for (const [column, game] of row.entries()) {
      const count = game.players.length
      const label = (count === game.count ? count : count + '/' + game.count) + '人'
      const players = []
      for (const [i, line] of _.chunk(game.players, 3).entries()) {
        const width = roster ? 272 : (wide ? 399 : 389) / line.length
        for (const [j, user] of line.entries()) {
          players.push({
            user, width, left: (wide ? 28 : 17) + j * width,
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
  top = compactCards(singles, columns, top, cards)
  const height = top + (others.length ? 84 + Math.ceil(others.length / 4) * 98 : 0) + 12
  return { cards, others, top, height }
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
    // 小群给昵称和封面留足空间，长名单按分区独立切换三列。
    const columns = members.length <= 4 || users.length === 1 ? 1 : users.length > 8 ? 3 : 2
    const rowHeight = columns === 3 ? 88 : 94
    const height = Math.ceil(users.length / columns) * rowHeight
    const cells = users.map((user, i) => {
      const row = Math.floor(i / columns)
      const count = Math.min(columns, users.length - row * columns)
      const width = 856 / count
      const coverWidth = count === 1 ? 320 : count === 2 ? 151 : width - 92
      return { user, width, coverWidth, left: i % columns * width, top: row * rowHeight, compact: count === 3 }
    })
    sections.push({ cells, title, height, top, rowHeight })
    top += height + 97
  }
  return {
    sections, height: top + 21, showStats,
    dense: stats.length > 4 || (stats.length === 4 && stats.some(item => item.count >= 10))
  }
}

// 两种引擎共用卡片位置、分组及画布尺寸。限制超长图的总像素数。
export function groupLayout (page, renderScale) {
  const layout = page.playing ? gameLayout(page.members) : statusLayout(page)
  const width = 920
  const scale = Math.min(2, Math.max(0.5, Number(renderScale) / 100 || 1), Math.sqrt(16000000 / (width * layout.height)))
  return {
    ...layout, width, scale, banner: page.playing ? 'night.png' : 'day.png',
    title: page.playing ? '群友在玩什么' : '群友状态',
    number: page.pages > 1 ? page.index + ' / ' + page.pages : ''
  }
}
