import { searchSheet } from '../pictures/store.js'
import { renderManual } from './sheet.js'
import { Config } from '#components'
import palette from '../../resources/push/palette.cjs'
import { canvasPKG, createCanvas, drawImages, toImage } from './canvas.js'
import { box, fit, icon, photo, steamMark, text } from './drawing.js'

const white = '#f4fbf9'
const dim = '#b6cbd0'
const mint = '#82efd1'
const green = '#b4f395'
const amber = '#ffca90'
const line = '#b6cbd033'

function gradient (ctx, w, h, stops, axis = 'horizontal') {
  const fill = ctx.createLinearGradient(0, 0, axis === 'vertical' ? 0 : w, axis === 'horizontal' ? 0 : h)
  for (const [offset, color] of stops) fill.addColorStop(offset, color)
  box(ctx, 0, 0, w, h, fill)
}

function header (ctx, title, right, detail = false) {
  const y = detail ? 41 : 45
  const size = detail ? 28 : 36
  steamMark(ctx, 30, y - size / 2, white, '#172f35', size)
  text(ctx, title, 42 + size, y, detail ? 22 : 30, white, 400, 'Bold')
  ctx.textAlign = 'right'
  text(ctx, right, 770, y, 16, detail ? white : dim)
  ctx.textAlign = 'left'
}

function rating (ctx, review, x, y, full = false) {
  const color = review?.mixed ? amber : mint
  if (!review) return text(ctx, '暂无评测', x, y, full ? 19 : 15, dim)
  const size = full ? 22 : 17
  icon(ctx, 'like', x, y - size / 2, size, color)
  const label = full ? review.label : review.rate + '% 好评'
  return size + 6 + text(ctx, label, x + size + 6, y, full ? 20 : 15, color, 144, 'Bold')
}

function price (ctx, offer, x, y, compact = false) {
  const { discount, current, original } = offer
  const badge = compact ? 25 : 31
  if (compact) ctx.textAlign = 'right'
  if (discount) {
    const size = compact ? 16 : 19
    ctx.font = size + 'px Bold'
    const w = ctx.measureText(discount).width + 16
    const cy = compact ? y - 33 : y
    box(ctx, compact ? x - w : x, cy - badge / 2, w, badge, green, 6)
    text(ctx, discount, compact ? x - 8 : x + 8, cy, size, '#133713', w, 'Bold')
    if (!compact) x += w + 11
  }
  const w = fit(ctx, current, x, y, compact ? 26 : 34, white, compact ? 120 : 185)
  if (original) {
    const left = compact ? x : x + w + 11
    const cy = compact ? y + 29 : y
    const width = fit(ctx, original, left, cy, compact ? 15 : 18, dim, 96, 'MiSans')
    box(ctx, compact ? left - width : left, cy, width, 1, dim)
  }
  ctx.textAlign = 'left'
}

function banner (ctx, card, image, bg) {
  const { title, height } = card
  if (image) photo(ctx, image, { x: 81, y: 0, w: 829, h: height })
  gradient(ctx, 740, height, [[0, '#051b22bf'], [0.65, '#051b2200']])
  gradient(ctx, 740, height, [[0.12, bg], [0.68, bg + '00']])
  icon(ctx, 'check', 26, 32, 17, mint)
  text(ctx, '同名游戏', 48, 41, 15, mint, 80, 'Bold')
  box(ctx, 120, 31, 1, 20, '#b6cbd066')
  text(ctx, 'AppID ' + card.appid, 133, 41, 15, dim)
  title.forEach((str, i) => fit(ctx, str, 26, 87 + i * 48, 36, white, 385))
  const x = rating(ctx, card.review, 26, height - 111)
  text(ctx, card.subtitle, 40 + x, height - 111, 15, dim, 260)
  price(ctx, card.price, 26, height - 52)
}

function row (ctx, card, image) {
  const { kind, height, dlc, title, subtitle } = card
  box(ctx, 0, 0, 740, height, '#ffffff10')
  gradient(ctx, 740, height, [[0, '#142b3200'], [1, '#142b32a8']])
  photo(ctx, image, { x: 12, y: (height - 92) / 2, w: 198, h: 92, r: 10 })
  const y = 27 + (subtitle ? 0 : 14)
  ctx.font = '15px Bold'
  const w = ctx.measureText(kind).width + 16
  box(ctx, 226, y - 12, w, 24, dlc ? '#ffc57320' : '#82efd11c', 5)
  text(ctx, kind, 234, y, 15, dlc ? '#ffdc9b' : mint, w, 'Bold')
  text(ctx, 'AppID ' + card.appid, 235 + w, y, 15, dim)
  box(ctx, 422, y - 9, 1, 18, line)
  rating(ctx, card.review, 436, y)
  title.forEach((str, i) => fit(ctx, str, 226, y + 33 + i * 28, 21, white, 370))
  if (subtitle) text(ctx, subtitle, 226, height - 26, 15, dim, 370)
  price(ctx, card.price, 722, height / 2 + (card.price.discount ? 4 : 0), true)
}

async function search (ctx, layout, signal) {
  const { height, cards } = layout
  gradient(ctx, 800, height, [[0, '#214447'], [0.49, '#142b32'], [1, '#162634']], 'diagonal')
  header(ctx, '游戏搜索', layout.total)
  icon(ctx, 'search', 30, 95, 25, mint)
  fit(ctx, layout.keyword, 65, 107, 25, white, 440)
  ctx.textAlign = 'right'
  text(ctx, layout.tally, 770, 107, 16, dim)
  ctx.textAlign = 'left'
  const slots = cards.map(card => ({ source: card.image, fallback: card.fallback, card }))
  await drawImages(ctx, slots, (ctx, image, { card }) => {
    const bg = palette(image, true, canvasPKG.createCanvas, true)?.bg || '#1a343d'
    ctx.save()
    ctx.translate(30, card.top)
    box(ctx, 0, 0, 740, card.height, bg, 16)
    ctx.clip()
    if (card.hero) banner(ctx, card, image, bg)
    else row(ctx, card, image)
    ctx.restore()
  }, signal)
}

function masthead (ctx, layout, image) {
  const { game, mast, title, tags, height } = layout
  const bg = palette(image, true, canvasPKG.createCanvas, true)?.bg || '#1a343d'
  // 截图与本体封面可能先于横幅到达，取色后在已有内容下方补底色。
  ctx.save()
  ctx.globalCompositeOperation = 'destination-over'
  box(ctx, 0, 0, 800, height, bg)
  ctx.restore()
  if (image) photo(ctx, image, { x: 0, y: 0, w: 800, h: mast })
  gradient(ctx, 800, mast, [[0, '#0c202272'], [0.59, '#0c202200']])
  gradient(ctx, 800, mast, [[0, '#020e17aa'], [0.3, '#020e1700'], [0.4, bg + '00'], [1, bg]], 'vertical')
  header(ctx, layout.heading, 'AppID ' + game.appid, true)
  const top = mast - title.length * 56 - (tags.length ? 41 : 0)
  title.forEach((str, i) => fit(ctx, str, 30, top + 28 + i * 56, 42, white, 740))
  ctx.textAlign = 'center'
  for (const { name, x, width } of tags) {
    box(ctx, x, mast - 27, width, 27, '#b6cbd026', 5)
    fit(ctx, name, x + width / 2, mast - 13.5, 15, white, width - 8, 'MiSans')
  }
  ctx.textAlign = 'left'
}

function stats (ctx, { price: offer, review }, top) {
  price(ctx, offer, 30, top + (offer.note ? 45 : 60))
  if (offer.note) {
    let x = 30
    if (offer.saving) {
      x += fit(ctx, offer.saving, x, top + 84, 16, green, 210)
      x += text(ctx, ' · ', x, top + 84, 16, dim)
    }
    fit(ctx, offer.note, x, top + 84, 16, dim, 402 - x, 'MiSans')
  }
  box(ctx, 420, top + 30, 1, 60, line)
  box(ctx, 30, top + 119, 740, 1, line)
  rating(ctx, review, 456, top + (review ? 42 : 60), true)
  if (!review) return
  ctx.textAlign = 'right'
  text(ctx, review.count, 770, top + 42, 15, dim, 148)
  ctx.textAlign = 'left'
  const x = 470 + text(ctx, review.rate + '%', 456, top + 76, 24, white, 100, 'Bold')
  box(ctx, x, top + 72, 770 - x, 8, line, 4)
  if (review.rate) box(ctx, x, top + 72, (770 - x) * review.rate / 100, 8, review.mixed ? amber : mint, 4)
}

async function detail (ctx, layout, signal) {
  const { game, mast, copy, lines, pictures, info, height } = layout
  const slots = [{ source: layout.hero, fallback: game.image, hero: true }]
  if (game.parent) {
    box(ctx, 30, mast + 20, 740, 84, '#ffcb7614', 12)
    slots.push({ source: game.parent.image, x: 44, y: mast + 32, w: 128, h: 60, r: 6 })
    fit(ctx, '需要本体《' + game.parent.name + '》', 188, mast + 49, 19, '#ffdf99', 568)
    text(ctx, 'AppID ' + game.parent.id + ' · 此 DLC 无法独立运行', 188, mast + 76, 16, dim)
  }
  stats(ctx, game, layout.stats)
  lines.forEach((str, i) => fit(ctx, str, 30, copy + 37 + i * 32, 19, white, 740, 'MiSans'))
  for (const fact of info) {
    text(ctx, fact.label, 30, fact.top + 14, 17, dim)
    fact.lines.forEach((str, i) => fit(ctx, str, 142, fact.top + 14 + i * 27, 17, white, 628, 'MiSans'))
  }
  if (layout.platformRow) {
    const { systems, chinese, top } = layout.platformRow
    text(ctx, '平台与语言', 30, top + 14, 17, dim)
    let x = 142
    for (const [name, value] of [['monitor', systems], ['language', chinese]]) {
      if (!value) continue
      icon(ctx, name, x, top + 4, 19, dim)
      x += text(ctx, value, x + 26, top + 14, 17, white) + 46
    }
  }
  box(ctx, 30, height - 55, 740, 1, line)
  await drawImages(ctx, [...slots, ...pictures], (ctx, image, slot) => {
    if (slot.hero) masthead(ctx, layout, image)
    else photo(ctx, image, { r: 10, ...slot })
  }, signal)
}

export async function render (layout, signal = AbortSignal.timeout(12000)) {
  if (layout.cards) return renderManual(searchSheet({ layout }), layout.scale, signal)
  if (!canvasPKG) return Config.tips.makeImageFailedTips
  const { width, height, scale, footer } = layout
  const { canvas, ctx } = createCanvas(Math.ceil(width * scale), Math.ceil(height * scale))
  ctx.scale(scale, scale)
  ctx.textBaseline = 'middle'
  ctx.imageSmoothingQuality = 'high'
  const draw = layout.cards ? search : detail
  await draw(ctx, layout, signal)
  ctx.textAlign = 'right'
  text(ctx, footer, width - 30, height - 27, 15, dim)
  return toImage(canvas)
}
