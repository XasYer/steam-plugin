import { gamePage, gameFooter, ink, muted, section } from './covers.js'
import { frame, paper, tabs } from './manual.js'

export function portrait (p, user, x, y, size) {
  const color = user.tone.color
  const r = size / 2
  p.rect(x - 3, y - 3, size + 6, size + 6, color, r + 3)
  p.rect(x - 1, y - 1, size + 2, size + 2, paper.panel, r + 1)
  p.image(user.avatar, x, y, size, size, r)
  const dot = Math.max(5, size * 0.14)
  const left = x + size * 0.86 - dot
  const top = y + size * 0.86 - dot
  p.rect(left - 2, top - 2, dot * 2 + 4, dot * 2 + 4, paper.panel, dot + 2, true)
  p.rect(left, top, dot * 2, dot * 2, color, dot, true)
}

export function nickname (p, user, x, cy, width, size) {
  const second = user.showSteam && user.steamName
  p.text(user.name, x, cy - (second ? size * 0.52 : 0), width, size, ink, true, 'left', Math.min(size, 14))
  p.text(second || '', x, cy + size * 0.64, width, Math.max(13, size - 4), muted, false, 'left', 12)
}

export function stateBadge (p, user, x, cy, w, showLast = true) {
  const { state, tone, last } = user
  const timed = showLast && state === 'offline' && last
  const label = timed || tone.label
  const size = w < 106 ? 16 : 18
  const h = w < 106 ? 28 : 34
  p.rect(x, cy - h / 2, w, h, tone.bg, h / 2, true)
  p.icon(timed ? 'clock' : state, x + 9, cy - size / 2, size, tone.ink)
  p.text(label, x + size + 14, cy, w - size - 22, size, tone.ink, true, 'center', 12)
}

function member (p, cell, y, h) {
  const { user, compact, dense, stacked, width, coverWidth } = cell
  const x = 32 + cell.left
  const cy = y + h / 2
  if (cell.top) p.rect(x + 13, y, width - 26, 1, paper.line)
  if (cell.split) p.rect(x, y + 12, 1, h - 24, paper.line)
  const size = dense ? 42 : compact ? 50 : 60
  const left = x + (dense ? 11 : compact ? 15 : 20)
  const start = left + size + (dense ? 10 : 16)
  portrait(p, user, left, stacked ? y + 10 : cy - size / 2, size)
  const statusW = user.last ? Math.min(152, width - 22) : compact ? 78 : 98
  const side = user.game ? coverWidth : statusW
  if (dense || stacked) {
    nickname(p, user, start, y + (stacked ? 30 : 26), x + width - start - 9, width < 180 ? 17 : 19)
  } else if (compact) {
    const room = x + width - start - 12
    const w = user.showSteam ? room * 0.52 : room
    p.text(user.name, start, y + 25, w, 20, ink, true, 'left', 14)
    if (user.showSteam) p.text(user.steamName, start + w + 6, y + 25, room - w - 6, 16, muted, false, 'left', 12)
  } else nickname(p, user, start, cy, width - side - 133, 24)

  const center = stacked ? y + 79 : dense ? y + 70 : compact ? y + 60 : cy
  const bx = stacked ? x + (width - side) / 2 : compact ? start : x + width - 19 - side
  if (user.game) {
    const h = compact ? 33 : 58
    const r = compact ? 8 : 12
    p.image(user.game.image, bx, center - h / 2, side, h, r)
    p.rect(bx, center - h / 2, side, h, '#201931aa', r, true)
    p.text(user.game.name, bx + 6, center, side - 12, compact ? 17 : 21, paper.panel, true, 'center', 13)
  } else stateBadge(p, user, bx, center, side)
}

function totals (p, stats, dense) {
  const step = 872 / stats.length
  const w = step - 16
  stats.forEach(({ key, tone, count }, i) => {
    const x = 32 + i * step
    frame(p, paper, x, 151, w, 88, tone.bg)
    p.icon(key, x + 17, 178, 34, tone.ink)
    p.text(tone.label, x + 64, dense ? 177 : 195, dense ? w - 74 : w * 0.35, 20, tone.ink, true, 'left', 14)
    const start = dense ? 64 : Math.max(127, w * 0.57)
    p.text(count, x + start, dense ? 212 : 195, w - start - 14, 31, ink, true, dense ? 'left' : 'right', 18)
  })
}

export function groupStatusSheet ({ page, layout }) {
  const p = gamePage('group-status', layout.title, page.total + ' 个 Steam 账号　·　' + page.time, layout.width)
  if (layout.showStats) totals(p, page.stats, layout.dense)
  for (const group of layout.sections) {
    const { cells, top, rowHeight, title, height } = group
    const key = cells[0].user.state
    const color = key === 'playing' ? tabs[0] : key === 'offline' ? paper.off : tabs[1]
    const y = section(p, top, title, cells.length + ' 人', key, color)
    frame(p, paper, 32, y, 856, height)
    for (const cell of cells) member(p, cell, y + cell.top, rowHeight)
  }
  return gameFooter(p, layout.height - 85, '群友状态　·　离线时间以 Steam 记录为准')
}
