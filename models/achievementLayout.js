import { displayLimit, gridRows } from './gridColumns.js'
import { wrap } from './storeLayout.js'

const width = 1000
const pad = 36
const inner = width - 2 * pad
const gap = 12
const white = '#f6f7fb'
const muted = '#c4ccda'
const purple = '#c6afff'
const accent = 'accent'
const titles = { personal: '个人成就', global: '全球成就统计', stats: '游戏统计' }
const numbers = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 15 })

const symbols = {
  trophy: 'M6 3h12v6a6 6 0 0 1-12 0zM6 5H2c0 5 1 7 5 7M18 5h4c0 5-1 7-5 7m-5 3v5m-5 1h10',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3',
  check: 'M5 12l4 4L19 6',
  globe: 'M2 12a10 10 0 1 1 20 0a10 10 0 1 1-20 0M8 12a4 10 0 1 1 8 0a4 10 0 1 1-8 0M2 12h20',
  graph: 'M4 21h17M5 16v-5m7 5V3m7 13V7',
  gem: 'M2 9l5-6h10l5 6-10 12zm0 0h20M9 3l-1 6 4 12 4-12-1-6',
  user: 'M8 7a4 4 0 1 1 8 0a4 4 0 1 1-8 0M4 21v-2a6 5 0 0 1 6-5h4a6 5 0 0 1 6 5v2'
}

function label (l, value, x, y, w, size, color = white, bold = true, align = 'left') {
  if (value !== '' && value != null) l.labels.push({ value: String(value), x, y, w, size, color, bold, align })
}

function mark (l, key, x, y, size, color = accent) {
  l.marks.push({ path: symbols[key], x, y, size, color })
}

// Steam 社区旧地址不允许浏览器读取图标像素。优先使用同一素材的跨域 CDN，保留原地址回退。
function thumbnail (l, url, x, y, size, card, badge = '') {
  const source = url?.replace(/^https?:\/\/steamcdn-a\.akamaihd\.net\/steamcommunity\/public\/images\/apps\//,
    'https://shared.akamai.steamstatic.com/community_assets/images/apps/')
  l.images.push({ source, fallback: source !== url ? url : '', x, y, size, card, badge, path: symbols[badge] })
}

function metric (l, center, name, value, color = white) {
  label(l, name, center - 130, 315, 260, 18, muted, false, 'center')
  label(l, value, center - 130, 357, 260, 33, color, true, 'center')
}

function rateText (rate) {
  if (rate == null) return ''
  if (rate > 0 && rate < 0.1) return '<0.1%'
  if (rate < 100 && rate > 99.9) return '>99.9%'
  return rate.toFixed(1) + '%'
}

function medal (l, row, x, title) {
  thumbnail(l, row.image, x, 303, 68)
  mark(l, 'gem', x + 83, 291, 18)
  label(l, title, x + 107, 301, 199, 16, accent, false)
  label(l, wrap(row.name, 10, 1)[0], x + 83, 335, 225, 23)
  label(l, '全球 ' + rateText(row.rate) + ' 解锁', x + 83, 369, 220, 16, muted, false)
}

// 未知比例不参与稀有度判断，始终排在已有数据之后。
function orderByRate (direction) {
  return (a, b) => a.rate == null || b.rate == null
    ? Number(a.rate == null) - Number(b.rate == null)
    : (a.rate - b.rate) * direction
}

function achievementGroups (l, rows) {
  const rated = rows.filter(row => row.rate != null)
  const global = l.kind === 'global'
  if (global) {
    const rank = [...rows].sort(orderByRate(-1))
    if (rated.length === 1) {
      l.dividers = [345, 655]
      metric(l, 190, '全部成就', rows.length + ' 项')
      metric(l, 500, '全球解锁率', rateText(rank[0].rate), accent)
      metric(l, 810, '尚未解锁的玩家', rateText(100 - rank[0].rate))
    } else {
      l.dividers = [384, 731]
      medal(l, rank[0], 58, '解锁率最高')
      medal(l, rank[rated.length - 1], 407, '解锁率最低')
      metric(l, 841, '低于 5%', rated.filter(a => a.rate < 5).length + ' 项', purple)
    }
    l.note = '紫色标记解锁率低于 5% 的成就'
    return [{ title: '全部成就', icon: 'globe', note: '按全球解锁率从高到低排列', rows: rank }]
  }

  const done = rows.filter(row => !row.locked).sort(orderByRate(1))
  const todo = rows.filter(row => row.locked).sort(orderByRate(-1))
  const ratio = done.length / rows.length
  const percent = ratio === 1 ? 100 : Math.min(99.9, Math.round(ratio * 1000) / 10)
  l.ring = { ratio, text: ratio > 0 && !percent ? '<0.1%' : percent + '%' }
  l.dividers = [382, 574]
  label(l, '已解锁', 181, 315, 175, 18, muted, false)
  label(l, done.length + ' / ' + rows.length, 181, 357, 175, 34)
  metric(l, 478, '待解锁', todo.length + ' 项')
  if (done[0]?.rate != null) medal(l, done[0], 610, done.length === 1 ? '已解锁成就' : '已解锁中最稀有')
  else metric(l, 766, '全部成就', rows.length + ' 项')
  l.note = rated.length ? '卡片百分比为全球解锁率' : '暂无全球解锁率'
  const groups = [
    { title: '已解锁', icon: 'trophy', rows: done, note: rated.length ? '全球解锁率从低到高' : '' },
    { title: '待解锁', icon: 'lock', rows: todo, note: rated.length ? '全球解锁率从高到低' : '' }
  ]
  return ratio >= 0.8 ? groups.reverse() : groups
}

function statGroups (l, rows) {
  const records = rows.filter(r => !r.goal)
  const tasks = rows.filter(r => r.goal).sort((a, b) => a.goal - b.goal)
  l.dividers = [345, 655]
  metric(l, 190, '统计项目', rows.length + ' 项')
  if (tasks.length) {
    const next = tasks.find(r => r.value < r.goal)
    metric(l, 500, '已达成的渔夫目标', tasks.filter(r => r.value >= r.goal).length + ' / ' + tasks.length)
    metric(l, 810, '距下个目标', next ? (next.goal - next.value) + ' 个任务' : '全部达成')
  } else {
    metric(l, 500, '非零记录', rows.filter(r => r.value !== 0).length + ' 项')
    metric(l, 810, '本次展示', l.shown + ' 项')
  }
  l.note = '各项数值按 Steam 原始记录展示'
  return [
    { title: '游戏记录', icon: 'graph', rows: records, note: 'Steam 记录值' },
    { title: '渔夫任务', icon: 'trophy', rows: tasks, note: '各成就单独计数' }
  ]
}

function bar (l, x, y, w, ratio, color) {
  l.bars.push({ x, y, w, filled: ratio > 0 ? Math.max(2, w * Math.min(1, ratio)) : 0, color })
}

function lines (l, text, x, y, w, size, maxLines, color = white, bold = true) {
  const parts = wrap(String(text || ''), w / size, maxLines)
  parts.forEach((part, i) => label(l, part, x, y + i * (size + 4), w, size, color, bold))
  return parts.length
}

function achievementCard (l, item, card, columns) {
  const { x, y, w, h } = card
  const dense = columns > 2
  const stacked = columns > 4
  const global = l.kind === 'global'
  const size = stacked ? 49 : dense ? 56 : 70
  const inset = dense ? 12 : 17
  const top = stacked ? y + 12 : y + (h - size) / 2
  const left = x + inset
  const start = left + size + (dense ? 12 : 18)
  const room = w - inset - (start - x)
  const color = global && item.rate < 5 ? purple : item.locked ? muted : accent
  const rate = rateText(item.rate)
  const badge = global ? '' : item.locked ? 'lock' : 'check'
  thumbnail(l, item.image, left, top, size, item.locked ? null : card, badge)
  if (stacked) {
    label(l, rate, start, top + size / 2, room, 17, color, true, 'right')
    lines(l, item.name, left, y + 83, w - inset * 2, 16, 2)
  } else if (dense) {
    const count = lines(l, item.name, start, y + (rate ? 25 : 37), room, 18, 2)
    label(l, rate, start, y + (count > 1 ? 73 : 61), room, 16, color)
  } else {
    const titleWidth = room - (rate ? 83 : 0)
    const count = lines(l, item.name, start, y + 30, titleWidth, 21, 2)
    label(l, rate, start + room - 80, y + 30, 80, 19, color, true, 'right')
    lines(l, item.note, start, y + (count > 1 ? 82 : 63), room, 16, count > 1 ? 1 : 2, muted, false)
  }
  if (global && rate) {
    const xBar = stacked ? left : start
    bar(l, xBar, y + h - 17, stacked ? w - 2 * inset : room, item.rate / 100, color)
  }
}

function statCard (l, item, card, columns) {
  const { x, y, w } = card
  const compact = columns >= 4
  const left = x + (compact ? 14 : 21)
  const end = x + w - (compact ? 14 : 21)
  const size = item.goal ? 65 : compact ? 36 : 46
  const start = left + (item.image ? size + 12 : 0)
  if (item.image) thumbnail(l, item.image, left, y + (item.goal ? 27 : 20), size, card)
  if (item.goal) {
    const room = end - start
    label(l, item.name, start, y + 32, room - 125, 21)
    label(l, item.value + ' / ' + item.goal, end - 123, y + 32, 123, 24, accent, true, 'right')
    bar(l, start, y + 58, room, item.value / item.goal, accent)
    const note = item.value >= item.goal ? '已达成' : `还差 ${item.goal - item.value} 个任务`
    label(l, note, start, y + 85, room, 16, muted, false)
    return
  }
  const font = compact ? 16 : 19
  const name = item.name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_.]+/g, ' ')
  lines(l, name, start, y + 28, end - start, font, 2, muted)
  label(l, numbers.format(item.value), left, y + (compact ? 82 : 99), end - left, compact ? 29 : 37)
  lines(l, item.note, left, y + (compact ? 114 : 142), end - left, compact ? 13 : 15, 1, muted, false)
}

// 说明较长的成就保留双列。条目较多时依次切换到横向紧凑卡和图标在上的窄卡。
function grid (l, group, visible, y) {
  const stats = l.kind === 'stats'
  const tasks = group.icon === 'trophy' && stats
  const n = l.shown
  const columns = tasks ? 2 : n > 120 ? 6 : n > 80 ? 5 : n > 48 ? 4 : stats || n > 24 ? 3 : 2
  const h = stats
    ? tasks ? 118 : columns >= 4 ? 138 : 170
    : (columns > 4 ? 126 : columns > 2 ? 99 : 114) + (l.kind === 'global' ? 14 : 0)
  const color = group.icon === 'lock' ? muted : accent
  mark(l, group.icon, pad, y + 28, 27, color)
  label(l, group.title, pad + 38, y + 42, 108, 26)
  const tally = visible.length === group.rows.length ? visible.length : visible.length + ' / ' + group.rows.length
  label(l, tally, pad + 50 + group.title.length * 26, y + 43, 175, 21, color, false)
  label(l, group.note, width - pad - 450, y + 43, 450, 16, muted, false, 'right')
  y += 77
  for (const row of gridRows(visible, columns)) {
    const w = (inner + gap) / row.length - gap
    row.forEach((item, i) => {
      const card = { x: pad + (w + gap) * i, y, w, h }
      l.cards.push(card)
      if (stats) statCard(l, item, card, columns)
      else achievementCard(l, item, card, columns)
    })
    y += h + gap
  }
  return y - gap
}

export function achievementLayout (data, hiddenLength, renderScale) {
  const { title, appid, username, steamName, kind, rows, hero, fallback } = data
  const shown = Math.min(rows.length, displayLimit(hiddenLength))
  const l = {
    width, kind, shown, hero, fallback, cards: [], images: [], labels: [], marks: [], bars: []
  }
  label(l, 'Steam', 86, 53, 78, 22)
  label(l, titles[kind], 190, 53, 260, 22, white, false)
  const heading = wrap(title, 13, 2)
  heading.forEach((s, i) => label(l, s, 42, heading.length > 1 ? 110 + i * 50 : 140, 600, heading.length > 1 ? 43 : 57))
  mark(l, kind === 'global' ? 'globe' : 'user', 42, 196, 23)
  const player = kind === 'global' ? '全球玩家' : wrap(username || '玩家', 19, 1)[0]
  label(l, player + '　·　AppID ' + appid, 76, 207, 515, 19, white, false)
  if (steamName) label(l, 'Steam · ' + wrap(steamName, 24, 1)[0], 76, 237, 515, 17, '#e2e8f3', false)

  const groups = (kind === 'stats' ? statGroups(l, rows) : achievementGroups(l, rows)).filter(g => g.rows.length)
  // 标题和汇总始终使用完整数据。上限按整张图计算，有余量时为第二组保留展示位置。
  let y = 412
  let remaining = shown
  for (const [i, group] of groups.entries()) {
    if (!remaining) break
    const count = groups.length > 1 && i === 0 && shown > 1
      ? Math.max(1, Math.min(shown - 1, Math.round(shown * group.rows.length / rows.length)))
      : remaining
    y = grid(l, group, group.rows.slice(0, count), y)
    remaining -= count
  }
  l.height = y + 98
  const note = (shown < rows.length ? `展示 ${shown} / ${rows.length} 项　·　` : '') + l.note
  label(l, 'steam-plugin', pad, y + 61, 190, 15, muted)
  label(l, note, 245, y + 61, width - pad - 245, 15, muted, false, 'right')
  l.scale = Math.min(2, Math.max(0.5, renderScale / 100 || 1), 15500 / l.height, Math.sqrt(16000000 / (width * l.height)))
  return l
}
