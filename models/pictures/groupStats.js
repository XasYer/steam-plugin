import { cover, gamePage, gameFooter, ink, muted, section } from './covers.js'
import { frame, paper, tabs } from './manual.js'

function topRank (p, x, y) {
  p.rect(x, y, 109, 32, ink, 9, true)
  p.rect(x + 2, y + 2, 105, 28, tabs[4], 7, true)
  p.icon('crown', x + 10, y + 6, 20, ink)
  p.text('第 1 名', x + 37, y + 16, 65, 17, ink, true)
}

function game (p, cell, x, y, color) {
  const { width: w, height: h, name, value, unit, rank } = cell
  const amount = value + ' ' + unit
  if (rank === 1) {
    cover(p, cell, x, y, w, h, 495)
    topRank(p, x + 22, y + 16)
    p.text(name, x + 22, y + 78, 364, 32, ink, true, 'left', 18)
    p.text(amount, x + 22, y + 123, 345, 26, color, true)
    return
  }
  cover(p, cell, x, y, w, h, h - 53, 'top')
  p.rect(x + 9, y + 8, 38, 25, rank < 4 ? tabs[4] : paper.panel, 7, true)
  p.text(rank, x + 10, y + 21, 36, 17, ink, true, 'center', 11)
  const room = Math.min(w * 0.39, amount.length * 12 + 14)
  p.text(name, x + 12, y + h - 26, w - room - 28, 19, ink, true, 'left', 14)
  p.text(amount, x + w - room - 12, y + h - 26, room, 18, color, true, 'right', 12)
}

function person (p, cell, x, y, color) {
  const { width: w, height: h, name, steamName, avatar, value, unit, rank } = cell
  const cy = y + h / 2
  const amount = value + ' ' + unit
  if (rank === 1) {
    cover(p, { image: avatar }, x, y, w, h, { x: 21, y: 18, w: 78, h: 78, r: 39 }, 'thumb')
    topRank(p, x + 119, y + 41)
    p.text(name, x + 254, cy - (steamName ? 16 : 0), 365, 28, ink, true, 'left', 18)
    p.text(steamName, x + 254, cy + 19, 365, 19, muted, false, 'left', 15)
    p.text(amount, x + 630, cy, 201, 32, color, true, 'right', 16)
    return
  }
  if (cell.split) p.rect(x - 1, cy - 22, 1, 44, paper.line)
  if (cell.rule) p.rect(x + 10, y, w - 20, 1, paper.line)
  p.text(rank, x + 5, cy, 33, 17, rank < 4 ? paper.keys[2] : muted, true, 'center', 12)
  p.image(avatar, x + 40, cy - 23, 46, 46, 23)
  const room = Math.min(w * 0.34, amount.length * 11 + 8)
  p.text(name, x + 96, cy - (steamName ? 12 : 0), w - room - 113, 19, ink, true, 'left', 14)
  p.text(steamName, x + 96, cy + 14, w - room - 113, 16, muted, false, 'left', 12)
  p.text(amount, x + w - room - 12, cy, room, 19, color, true, 'right', 12)
}

export function groupStatsSheet ({ page, layout }) {
  const summary = [page.group, page.summary].filter(Boolean).join('　·　')
  const p = gamePage('group-stats', layout.title, summary, layout.width)
  layout.sections.forEach((board, i) => {
    const key = board.time ? paper.keys[1] : paper.keys[0]
    section(p, board.top, board.title, '前 ' + board.cells.length + ' 名', board.icon, tabs[i % tabs.length])
    if (board.panel) frame(p, paper, 32, board.top + board.start, 856, board.panel)
    const draw = board.isGame ? game : person
    for (const cell of board.cells) draw(p, cell, 32 + cell.left, board.top + cell.top, key)
  })
  return gameFooter(p, layout.height - 85, '群内累计统计　·　时长单位为小时')
}
