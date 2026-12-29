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
  for (const card of cards) {
    if (card.hero) match(p, card, card.top)
    else result(p, card, card.top)
  }
  return gameFooter(p, layout.height - 85, 'Steam 商店搜索　·　' + region)
}

function product (p, layout) {
  const { game, hero, art, mast, title, tags } = layout
  cover(p, { image: hero, fallback: game.image }, 32, 151, 736, mast - 151, art, 'top')
  title.forEach((line, i) => p.text(line, 52, 151 + art + 34 + i * 48, 696, 38, ink, true, 'left', 24))
  for (const { name, x, width } of tags) {
    p.rect(x, mast - 45, width, 28, '#fffdf6cd', 7, true)
    p.text(name, x + 4, mast - 31, width - 8, 15, ink, true, 'center', 12)
  }
  const parent = game.parent
  if (!parent) return
  frame(p, paper, 32, mast + 18, 736, 84, paper.tint)
  p.image(parent.image, 45, mast + 30, 128, 60, 8)
  p.text('需要本体《' + parent.name + '》', 191, mast + 45, 555, 21, ink, true, 'left', 15)
  p.text('AppID ' + parent.id + '　·　此 DLC 无法独立运行', 192, mast + 76, 555, 17, paper.keys[2])
}

function storeStats (p, { price, review }, y) {
  const note = [price.saving, price.note].filter(Boolean).join('　·　')
  frame(p, paper, 32, y, 370, 106, paper.tint)
  offer(p, price, 49, y + (note ? 36 : 53), 336)
  if (note) p.text(note, 50, y + 77, 335, 17, muted, false, 'left', 13)
  frame(p, paper, 419, y, 349, 106, paper.panel)
  rating(p, review, 437, y + (review ? 33 : 53), 162, true)
  if (!review) return
  p.text(review.count, 596, y + 33, 154, 15, muted, false, 'right', 13)
  p.text(review.rate + '%', 437, y + 74, 85, 24, ink, true)
  p.rect(523, y + 68, 225, 12, paper.off, 6)
  p.rect(523, y + 68, 225 * review.rate / 100, 12, review.mixed ? paper.keys[2] : mint, 6)
}

function description (p, { copy, lines, pictures, info, factsTop, platformRow, height }) {
  lines.forEach((line, i) => p.text(line, 35, copy + 15 + i * 31, 730, 19, ink, false, 'left', 16))
  for (const { source, x, y, w, h } of pictures) {
    p.rect(x - 2, y - 2, w + 4, h + 4, ink, 12)
    p.image(source, x, y, w, h, 10)
  }
  if (!info.length && !platformRow) return
  frame(p, paper, 32, factsTop, 736, height - 85 - factsTop)
  for (const { top, label, lines } of info) {
    p.text(label, 52, top + 18, 106, 17, muted, true)
    lines.forEach((line, i) => p.text(line, 164, top + 18 + 27 * i, 584, 17, ink, false, 'left', 15))
  }
  if (platformRow) {
    const { systems, chinese, top } = platformRow
    p.text('平台与语言', 52, top + 18, 106, 17, muted, true)
    let left = 164
    for (const [icon, value] of [['monitor', systems], ['language', chinese]]) {
      if (!value) continue
      const width = icon === 'monitor' && chinese ? 265 : 748 - left
      p.icon(icon, left, top + 8, 20, paper.keys[1])
      p.text(value, left + 28, top + 18, width - 35, 17, ink, false, 'left', 13)
      left += width
    }
  }
}

export function storeSheet ({ layout }) {
  if (layout.cards) return searchSheet({ layout })
  const { game, width, heading, region, height } = layout
  const p = gamePage('detail', heading, 'AppID ' + game.appid + '　·　' + region, width)
  product(p, layout)
  storeStats(p, game, layout.stats)
  description(p, layout)
  return gameFooter(p, height - 85, 'Steam 商店　·　' + heading)
}
