import { cover, gameFooter, gamePage, ink, muted, section } from './covers.js'
import { paper, tabs } from './manual.js'

function tile (p, card) {
  const { x, y, w, h, role, art, ring, rule, priceBox } = card
  const side = role === 'horizontal' ? 'thumb' : role === 'tile' || role === 'spread' ? 'top' : 'right'
  cover(p, card, x, y, w, h, side === 'top' ? art.h : art.w, side)
  if (priceBox) {
    p.rect(x + w - 334, y + h - 84, 310, 62, ink, 14, true)
    p.rect(x + w - 332, y + h - 82, 306, 58, paper.panel, 12, true)
  }
  if (rule) p.rect(x + 14, y + rule, w - 28, 1, '#302e3033', 0, true)
  if (ring) {
    const left = x + ring.x
    const top = y + ring.y
    const { size, color, rate } = ring
    p.rect(left - 3, top - 3, size + 6, size + 6, paper.panel, size, true)
    p.ring(left, top, size, rate, color, paper.line)
    p.text(rate + '%', left + 6, top + size / 2, size - 12, 16, color, true, 'center', 11)
  }
  for (const icon of card.icons) {
    p.icon(icon.name, x + icon.x, y + icon.y - icon.size / 2, icon.size, icon.color)
  }
  for (const label of card.labels) {
    const { w, size, fill, color, bold, align, value, strike } = label
    const cy = y + label.y
    const left = x + label.x
    const h = size * 1.22 + 10
    if (fill) p.rect(left, cy - h / 2, w, h, fill, 6, true)
    p.text(value, left + (fill ? 3 : 0), cy, w - (fill ? 6 : 0), size, color, bold, align, Math.min(size, 11), strike)
  }
}

export function discountsSheet ({ layout }) {
  const { title, summary, detail, width, height, headings, slots, cards } = layout
  const p = gamePage('discounts', title, [summary, detail].filter(Boolean).join('　·　'), width)
  for (const group of headings) section(p, group.y - 43, group.label, group.detail, group.icon, group.accent)
  slots.forEach(({ y, time, note }, i) => {
    if (slots[i + 1]) p.rect(43, y + 20, 3, slots[i + 1].y - y, paper.line)
    p.rect(33, y + 9, 22, 22, ink, 11)
    p.rect(36, y + 12, 16, 16, tabs[5], 8)
    p.text(time, 62, y + 20, 110, 23, paper.keys[5], true, 'left', 14)
    p.text(note, 62, y + 50, 110, 15, muted, false, 'left', 12)
  })
  for (const card of cards) tile(p, card)
  return gameFooter(p, height - 85, title + '　·　' + layout.footer)
}
