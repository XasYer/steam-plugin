import { cover, gameFooter, gamePage, ink, mint, muted, section } from './covers.js'
import { frame, paper, tabs } from './manual.js'

// 领奖台的金银铜序号和后续卡片共用同一行位置，冠军额外标出皇冠。
function medal (p, { rank, featured, x, y }) {
  const w = featured ? 42 : 32
  const h = featured ? 36 : 24
  const color = featured ? [tabs[4], tabs[1], tabs[3]][rank - 1] : paper.panel
  p.rect(x + 6, y + 6, w, h, ink, 7, true)
  p.rect(x + 8, y + 8, w - 4, h - 4, color, 5, true)
  p.text(featured ? rank : String(rank).padStart(2, '0'), x + 8, y + 6 + h / 2, w - 4,
    featured ? 23 : 14, ink, true, 'center', 11)
}

function metrics (p, card, live) {
  const { primary, secondary, color, secondaryColor, percent, featured, h, w, meta } = card
  const pad = featured ? 15 : 9
  const x = card.x + pad
  const width = w - 2 * pad
  const bottom = card.y + h - (featured ? 42 : 34)
  const size = featured ? 15 : 12
  if (live) {
    const bar = bottom - (featured ? 10 : 28)
    p.rect(x, bar, width, 5, '#302e3026', 3, true)
    p.rect(x, bar, width * percent / 100, 5, color, 3, true)
    if (!featured) {
      p.text(primary, x, bottom - 42, width - 28, 17, color, true, 'left', 11)
      p.text('在线', x + width - 25, bottom - 42, 25, 11, muted, false, 'right')
      p.text(secondary, x, bottom - 9, width, size, muted, false, 'left', 10)
      return
    }
  }
  // 六列窄卡让每日峰值独占一行，避免六位数和上周升降相互挤压。
  if (card.stacked) {
    p.text(primary, x, bottom - 34, width, 14, color, true, 'left', 11)
    p.text(secondary, x, bottom - 12, width, 12, secondaryColor || muted, true, 'left', 10)
    return
  }
  const cy = bottom - meta / 2 - (live ? 5 : 0)
  const right = secondary ? width * (featured || live ? 0.48 : 0.45) : 0
  p.text(primary, x, cy, width - right - 3, live ? 22 : size, color, true, 'left', 10)
  p.text(secondary, x + width - right, cy, right, size, secondaryColor || muted, false, 'right', 10)
}

function tile (p, card, live) {
  const { x, y, w, h, art, lead, featured, rank, lines, font, discount, original, current } = card
  cover(p, card, x, y, w, h, art, 'top')
  if (rank) medal(p, card)
  if (lead) p.icon('crown', x + 15, y + art + 13, 22, paper.keys[2])
  const pad = featured ? 15 : 9
  const left = pad + (lead ? 27 : 0)
  lines.forEach((line, i) => p.text(line, x + left, y + art + (featured ? 24 + i * 26 : 18 + i * 19),
    w - left - pad, font, lead ? paper.keys[2] : ink, true, 'left', 11))
  if (card.meta) metrics(p, card, live)

  const cy = y + h - (featured ? 23 : 19)
  const room = w - pad * 2
  if (featured) p.rect(x + pad, y + h - 42, room, 1, '#302e3033', 0, true)
  if (discount) {
    p.rect(x + pad, cy - 10, 44, 20, tabs[0], 5, true)
    p.text(discount, x + pad + 1, cy, 42, 13, mint, true, 'center', 10)
  }
  const offset = discount ? 48 : 0
  const oldWidth = featured && original ? (room - offset) * 0.48 : 0
  if (oldWidth) p.text(original, x + pad + offset, cy, oldWidth, 14, muted, false, 'left', 11, true)
  p.text(current, x + pad + offset + oldWidth, cy, room - offset - oldWidth, featured ? 19 : 15, ink, true, 'right', 10)
}

function cell (p, entry, { annual, live, accent }) {
  const { x, y, w, h, rank, cost, lines, textWidth, current, discount, primary, secondary, color, secondaryColor } = entry
  const mid = y + h / 2
  const left = x + (rank ? 36 : 0)
  const size = annual ? 14 : 15
  if (entry.divider) p.rect(x + w + 13, y + h * 0.2, 1, h * 0.6, paper.line)
  if (rank) p.text(rank, x, mid, 32, 17, accent, true, 'left', 12)
  const start = mid - (lines.length - 1) * 10 - (annual ? 0 : 10)
  lines.forEach((line, i) => p.text(line, left, start + i * 20, textWidth, size, ink, true, 'left', 11))
  if (!annual) {
    const cy = start + lines.length * 20 + 3
    const split = secondary ? textWidth * (live ? 0.51 : 0.56) : textWidth
    p.text(primary + (live ? ' 在线' : ''), left, cy, split, 12, color, false, 'left', 10)
    p.text(secondary, left + split + 3, cy, textWidth - split - 3, 12, secondaryColor || muted, false, 'left', 10)
  }
  p.text(current, x + w - cost, mid - (discount ? 10 : 0), cost, size, ink, true, 'right', 10)
  p.text(discount, x + w - cost, mid + 13, cost, 12, mint, true, 'right', 10)
}

export function chartsSheet ({ layout }) {
  const { title, stamp, subtitle, width, height, headings, annual, hero, cards, lists, cells, live } = layout
  const detail = annual ? '按奖级分组　·　同档不分先后' : [subtitle, stamp].filter(Boolean).join('　·　')
  const p = gamePage('charts', title, detail, width)
  if (annual) {
    cover(p, { image: hero.hero || hero.image, fallback: hero.image }, 34, 151, width - 68, 143, 534)
    p.icon('crown', 61, 180, 43, paper.keys[2])
    p.text(stamp, 121, 202, 232, 47, ink, true, 'left', 26)
    p.text('BEST OF STEAM　·　' + subtitle, 64, 257, 328, 19, muted, true)
  }
  const icon = annual ? 'crown' : live || layout.kind === 'daily' ? 'pulse' : layout.ranked ? 'cart' : 'calendar'
  for (const head of headings) section(p, head.y - 43, head.label, head.detail, icon, head.color)
  for (const card of cards) tile(p, card, live)
  for (const list of lists) frame(p, paper, 34, list.top, width - 68, list.h)
  for (const [i, item] of cells.entries()) {
    if (i && item.y === cells[i - 1].y + cells[i - 1].h) p.rect(48, item.y, width - 96, 1, paper.line)
    cell(p, item, layout)
  }
  return gameFooter(p, height - 85, title + '　·　' + layout.footer)
}
