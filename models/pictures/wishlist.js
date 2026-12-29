import { gamePage, gameFooter, cover, section, ink, mint, muted } from './covers.js'
import { frame, paper, tabs } from './manual.js'

function priceRow (p, card, x, y, w) {
  const { hero, current, original, discount, regular } = card
  const badge = hero ? 79 : 56
  const h = hero ? 34 : 27
  if (discount) {
    p.rect(x, y - h / 2, badge, h, tabs[0], 7, true)
    p.text(discount, x, y, badge, hero ? 22 : 16, mint, true, 'center', 13)
    if (original) p.text('原价 ' + original, x + badge + 8, y, w * 0.6 - badge - 12, hero ? 17 : 15, muted, false, 'left', 12)
  } else if (regular) p.text('原价', x, y, w * 0.42, 16, muted)
  const room = discount ? w * 0.4 : w * 0.58
  p.text(current, x + w - room, y, room, hero ? 33 : 23, ink, true, 'right', 13)
}

function metadata (p, card, x, y, w, watch) {
  const ending = watch && card.date?.endsWith('结束')
  const size = card.hero ? 17 : 15
  p.text(card.date, x, y, w * 0.53, size, ending ? paper.keys[3] : muted, ending, 'left', 12)
  p.text('AppID ' + card.appid, x + w * 0.53, y, w * 0.47, size, muted, false, 'right', 12)
}

function bestDeal (p, card, watch) {
  const { left: x, top: y, width, height } = card
  const w = Math.round(width * 0.41)
  cover(p, card, x, y, width, height, width * 0.6)
  p.icon('tag', x + 25, y + 22, 26, mint)
  p.text('立省最多　' + card.saving, x + 60, y + 35, w - 35, 22, mint, true, 'left', 16)
  const { lines, size } = card.title
  lines.forEach((line, i) => p.text(line, x + 25, y + height * 0.4 + (i - (lines.length - 1) / 2) * 36, w, size, ink, true, 'left', 18))
  metadata(p, card, x + 25, y + height - 92, w, watch)
  priceRow(p, card, x + 25, y + height - 43, w)
}

function tile (p, card, coverHeight, watch) {
  const { left: x, top: y, width, height, title } = card
  const top = y + coverHeight
  const w = width - 26
  cover(p, card, x, y, width, height, coverHeight, 'top')
  title.lines.forEach((line, i) => p.text(line, x + 13, (top + y + height - 67) / 2 + (i - (title.lines.length - 1) / 2) * 21,
    w, title.size, ink, true, 'left', 14))
  metadata(p, card, x + 13, y + height - 59, w, watch)
  priceRow(p, card, x + 13, y + height - 26, w)
}

export function wishlistSheet ({ username, steamName, avatar, layout, time, watch }) {
  const { title, width, cards, subtotal, amount, savings, sales, remaining, note, countLabel } = layout
  const summary = countLabel + (sales ? '　·　' + sales + ' 款特惠' : '') + '　·　' + layout.order
  const owner = { name: username, avatar, steamName: steamName || layout.subtitle }
  const icon = watch ? 'reduction' : 'heart'
  const p = gamePage(watch ? 'price-watch' : 'wishlist', title, summary, width, owner)
  frame(p, paper, 32, 151, width - 64, 78, tabs[0])
  p.icon(icon, 55, 176, 28, mint)
  p.text(subtotal, 98, 190, 158, 22, ink, true, 'left', 16)
  p.text(amount, 258, 190, width - 620, 33, mint, true, 'left', 19)
  p.text(savings || (sales ? '' : '暂无特惠'), width - 344, 190, 284, 23, mint, true, 'right', 16)
  if (layout.sectionTop) section(p, layout.sectionTop, layout.section, remaining + ' 款', icon, watch ? tabs[1] : tabs[3])
  for (const card of cards) {
    if (card.hero) bestDeal(p, card, watch)
    else tile(p, card, layout.coverHeight, watch)
  }
  return gameFooter(p, layout.height - 85, [note, time].filter(Boolean).join('　·　'))
}
