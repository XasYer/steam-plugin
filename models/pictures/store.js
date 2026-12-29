import { cover, gameFooter, gamePage, ink, mint, muted } from './covers.js'
import { frame, paper, tabs } from './manual.js'

function rating (p, review, x, y, width, full = false) {
  const color = review?.mixed ? paper.keys[2] : mint
  const size = full ? 22 : 17
  if (!review) return p.text('暂无评测', x, y, width, size, muted)
  p.icon('like', x, y - size / 2, size, color)
  p.text(full ? review.label : review.rate + '% 好评', x + size + 6, y,
    width - size - 6, full ? 21 : 16, color, true, 'left', 13)
}

function offer (p, { discount, current, original }, x, y, w) {
  if (discount) {
    p.rect(x, y - 17, 75, 34, tabs[0], 7, true)
    p.text(discount, x, y, 75, 20, mint, true, 'center', 13)
    x += 86
    w -= 86
  }
  const priceWidth = original ? w * 0.55 : w
  p.text(current, x, y, priceWidth, 32, ink, true, 'left', 16)
  if (original) p.text('原价 ' + original, x + priceWidth, y + 3, w - priceWidth, 17, muted, false, 'right', 12)
}

function match (p, card, y) {
  const { height: h, title, subtitle } = card
  cover(p, card, 32, y, 736, h, 428)
  p.icon('check', 56, y + 25, 21, mint)
  p.text('同名游戏', 84, y + 36, 84, 18, mint, true)
  p.text('AppID ' + card.appid, 177, y + 36, 195, 17, muted)
  title.forEach((line, i) => p.text(line, 55, y + 88 + i * 48, 316, 35, ink, true, 'left', 19))
  rating(p, card.review, 56, y + h - 99, 111)
  p.text(subtitle, 178, y + h - 99, 192, 16, muted, false, 'left', 13)
  offer(p, card.price, 56, y + h - 45, 321)
}

function result (p, card, y) {
  const { height, kind, dlc, title, subtitle, price } = card
  cover(p, card, 32, y, 736, height, 194, 'thumb')
  const top = y + (subtitle ? 26 : 40)
  const w = Math.min(100, 19 + kind.length * 16)
  p.rect(253, top - 13, w, 26, dlc ? tabs[4] : tabs[0], 6, true)
  p.text(kind, 255, top, w - 4, 16, ink, true, 'center', 12)
  p.text('AppID ' + card.appid, 265 + w, top, 184 - w, 15, muted, false, 'left', 12)
  rating(p, card.review, 463, top, 148)
  title.forEach((line, i) => p.text(line, 253, top + 33 + i * 28, 360, 22, ink, true, 'left', 16))
  if (subtitle) p.text(subtitle, 253, y + height - 25, 365, 16, muted, false, 'left', 13)
  const cy = y + height / 2
  if (price.discount) {
    p.rect(686, cy - 45, 65, 25, tabs[0], 6, true)
    p.text(price.discount, 686, cy - 32, 65, 16, mint, true, 'center', 13)
  }
  p.text(price.current, 626, cy + 1, 125, 25, ink, true, 'right', 14)
  if (price.original) p.text('原价 ' + price.original, 622, cy + 32, 129, 15, muted, false, 'right', 12)
}

export function searchSheet ({ layout }) {
  const { cards, keyword, total, tally, width, region } = layout
  const p = gamePage('search', '游戏搜索', total, width)
  frame(p, paper, 32, 149, 736, 52, tabs[1], 12)
  p.icon('search', 49, 162, 26, ink)
  p.text(keyword, 87, 175, 390, 24, ink, true, 'left', 16)
  p.text(tally, 483, 175, 268, 17, ink, true, 'right', 13)
  let y = 220
  for (const card of cards) {
    if (card.hero) match(p, card, y)
    else result(p, card, y)
    y += card.height + 15
  }
  return gameFooter(p, y - 15, 'Steam 商店搜索　·　' + region)
}
