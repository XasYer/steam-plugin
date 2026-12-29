import { cover, gameFooter, gamePage, ink, mint, muted } from './covers.js'

function rank (p, x, y, label, color, compact = false) {
  const w = compact ? 30 : 44
  const h = compact ? 23 : 29
  p.rect(x, y, w, h, ink, 7, true)
  p.rect(x + 2, y + 2, w - 4, h - 4, color, 5, true)
  p.text(label, x + 2, y + h / 2, w - 4, compact ? 14 : 17, ink, true, 'center', 11)
}

function distribution (p, parts) {
  if (!parts.length) return
  const step = 852 / parts.length
  parts.forEach((part, i) => {
    p.rect(part.left, 153, part.width, 18, ink, 6)
    p.rect(part.left + 1.5, 154.5, part.width - 3, 15, part.color, 5)
    const x = 34 + i * step + (step - 122) / 2
    rank(p, x, 185, part.label, part.color)
    p.text(part.share, x + 54, 200, 77, 20, ink, true, 'left', 15)
  })
}

function hero (p, card) {
  const { left: x, top: y, width, height } = card
  cover(p, card, x, y, width, height, 514)
  rank(p, x + 25, y + 23, card.rank, card.color)
  p.text(card.label, x + 82, y + 38, 258, 19, muted, true)
  p.text(card.name, x + 24, y + 93, 356, 34, ink, true, 'left', 20)
  p.text(card.recent, x + 25, y + 151, 230, 27, mint, true, 'left', 17)
  p.text(card.share, x + 259, y + 151, 116, 18, mint, true, 'right', 14)
  p.text(card.lifetime, x + 26, y + 196, 340, 18, muted)
}

function tile (p, card, { columns, coverHeight }) {
  const { left: x, top: y, width, height } = card
  const tight = columns >= 5
  const pad = tight ? 8 : 14
  const w = width - pad * 2
  const top = y + coverHeight
  const size = tight ? 16 : 19
  const extra = card.extra || 0
  const clock = top + extra + (columns <= 3 ? 64 : tight ? 48 : 55)
  cover(p, card, x, y, width, height, coverHeight, 'top')
  rank(p, x + pad, y + pad, card.rank, card.color, tight)
  const lines = card.lines || [card.name]
  const titleY = top + (tight ? 18 : 21) + (lines.length === 1 ? extra / 2 : 0)
  lines.forEach((line, i) => p.text(line, x + pad, titleY + i * extra, w,
    lines.length > 1 ? extra - 2 : card.titleSize, ink, true, 'left', tight ? 12 : 14))
  p.icon('clock', x + pad, clock - size / 2, size, mint)
  p.text(card.recent, x + pad + size + 5, clock, (columns <= 3 ? w * 0.53 : w) - size - 5, size, mint, true, 'left', 13)
  if (columns <= 3) {
    p.text(card.lifetime, x + pad + w * 0.53, clock, w * 0.47, 17, muted, false, 'right', 12)
  } else {
    p.text(card.lifetime, x + pad, clock + (tight ? 24 : 30), w, tight ? 14 : 17, muted, false, 'left', 12)
  }
}

export function recentSheet ({ layout, username, steamName, avatar }) {
  const { width, cards, parts, duration, summary } = layout
  const p = gamePage('recent', '最近游玩', '近两周 ' + duration + '　·　' + summary, width, { name: username, steamName, avatar })
  distribution(p, parts)
  for (const card of cards) {
    if (card.hero) hero(p, card)
    else tile(p, card, layout)
  }
  const last = cards.at(-1)
  return gameFooter(p, last.top + last.height, parts.length ? '最近游玩　·　占比按近两周总时长计算' : '最近游玩　·　近两周记录')
}
