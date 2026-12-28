import { Config } from '#components'
import palette from '../../resources/push/palette.cjs'
import { canvasPKG, createCanvas, drawImages, toImage } from './canvas.js'
import { box, fit, icon, photo, steamMark, text } from './drawing.js'

const white = '#fbffff'
const dim = '#bdd2da'
const line = '#d5eef325'
const green = '#b5f198'
const gold = '#ffe1a0'

function right (ctx, label, x, y, size, color, width, font = 'MiSans') {
  ctx.textAlign = 'right'
  const used = fit(ctx, label, x, y, size, color, width, font)
  ctx.textAlign = 'left'
  return used
}

function gradient (ctx, w, h, stops) {
  const fill = ctx.createLinearGradient(0, 0, w, h)
  for (const [offset, color] of stops) fill.addColorStop(offset, color)
  return fill
}

function header (ctx, layout, image) {
  const { annual, accent, background, width, title, stamp, subtitle } = layout
  if (annual) {
    if (image) photo(ctx, image, { x: width * 0.2, y: 0, w: width * 0.8, h: 163 })
    box(ctx, 0, 0, width, 163, gradient(ctx, width, 0, [[0.2, background], [0.67, background + '00'], [1, '#0d182680']]))
    box(ctx, 0, 0, width, 163, gradient(ctx, 0, 163, [[0.45, background + '00'], [1, background]]))
    ctx.save()
    ctx.textAlign = 'center'
    ctx.shadowColor = '#101927'
    ctx.shadowBlur = 10
    ctx.translate(width - 151, 37)
    text(ctx, stamp, 0, 32, 52, gold, 148, 'Bold')
    text(ctx, 'BEST OF STEAM', 0, 74, 15, gold, 148, 'Bold')
    const branch = new canvasPKG.Path2D(layout.laurel)
    ctx.translate(-111, 0)
    ctx.fill(branch)
    ctx.translate(222, 0)
    ctx.scale(-1, 1)
    ctx.fill(branch)
    ctx.restore()
    text(ctx, '按奖级分组 · 同档不分先后', 26, 119, 14, dim)
  } else {
    const used = right(ctx, subtitle, width - 26, 49, 17, accent, 240, 'Bold')
    box(ctx, width - 44 - used, 45, 8, 8, accent, 4)
    right(ctx, stamp, width - 26, 76, 14, dim, 420)
  }
  const top = annual ? 33 : 24
  steamMark(ctx, 26, top, accent, '#172f35', 22)
  text(ctx, 'STEAM  CHARTS', 57, top + 11, 14, accent, 200, 'Bold')
  text(ctx, title, 26, top + 48, 33, annual ? gold : white, 600, 'Bold')
}

function medal (ctx, rank, featured) {
  if (!featured) {
    box(ctx, 0, 0, 32, 23, '#102533dc', 5)
    text(ctx, String(rank).padStart(2, '0'), 7, 11, 14, white, 22, 'Bold')
    return
  }
  ctx.fillStyle = [gold, '#d8e7fe', '#ffc4a2'][rank - 1] || gold
  ctx.fill(new canvasPKG.Path2D('M10 0H46V34L28 44L10 34Z'))
  ctx.textAlign = 'center'
  text(ctx, rank, 28, 19, 23, '#142733', 31, 'Bold')
  ctx.textAlign = 'left'
}

function metrics (ctx, card, live) {
  const { primary, secondary, color, secondaryColor, percent, featured, h, w, meta } = card
  const x = featured ? 15 : 9
  const width = w - 2 * x
  const bottom = h - (featured ? 42 : 34)
  const y = bottom - meta / 2
  const size = featured ? 14 : 12
  if (live) {
    const bar = bottom - (featured ? 10 : 28)
    box(ctx, x, bar, width, 4, line, 2)
    if (percent) box(ctx, x, bar, width * percent / 100, 4, color, 2)
    if (!featured) {
      fit(ctx, primary, x, bottom - 42, 17, color, width - 28)
      right(ctx, '在线', w - x, bottom - 42, 11, dim, 24)
      text(ctx, secondary, x, bottom - 9, size, dim, width)
      return
    }
  }
  const cy = y - (live ? 5 : 0)
  const used = right(ctx, secondary, w - x, cy, size, secondaryColor || dim, width * 0.48)
  fit(ctx, primary, x, cy, live ? 23 : size, color, width - used - 6)
}

function cardPrice (ctx, { current, original, discount, featured, h, w }) {
  const x = featured ? 15 : 9
  const y = h - (featured ? 23 : 19)
  const end = w - x
  let left = x
  if (featured) box(ctx, x, h - 42, w - 2 * x, 1, line)
  if (discount) {
    ctx.font = '12px Bold'
    const size = ctx.measureText(discount).width + 8
    box(ctx, x, y - 10, size, 20, green, 4)
    text(ctx, discount, x + 4, y, 12, '#112a1f', size, 'Bold')
    left += size + 6
  }
  const used = right(ctx, current, end, y, featured ? 18 : 15, white, end - left, 'Bold')
  if (featured && original && end - used - left > 34) {
    const width = fit(ctx, original, left, y, 13, dim, end - used - left - 6, 'MiSans')
    box(ctx, left, y, width, 1, dim)
  }
}

function tile (ctx, card, image, live) {
  const { x, y, w, h, art, lead, featured, rank, lines, font } = card
  const bg = palette(image, true, canvasPKG.createCanvas, true)?.bg || '#274053'
  ctx.save()
  ctx.translate(x, y)
  box(ctx, 0, 0, w, h, bg, featured ? 15 : 11)
  ctx.clip()
  if (lead) {
    ctx.lineWidth = 3
    ctx.strokeStyle = '#ffe1a0b0'
    ctx.stroke()
  }
  box(ctx, 0, 0, w, h, gradient(ctx, w, h, [[0, '#0c1d3000'], [1, '#0c1d3070']]))
  photo(ctx, image, { x: 0, y: 0, w, h: art })
  box(ctx, 0, 0, w, art, gradient(ctx, 0, art, [[0.82, bg + '00'], [1, bg]]))
  if (rank) medal(ctx, rank, featured)
  if (lead) icon(ctx, 'crown', 15, art + 13, 22, gold)
  const pad = featured ? 15 : 9
  const left = pad + (lead ? 27 : 0)
  lines.forEach((line, i) => fit(ctx, line, left, art + (featured ? 24 + i * 26 : 18 + i * 19), font,
    lead ? gold : white, w - left - pad))
  if (card.meta) metrics(ctx, card, live)
  cardPrice(ctx, card)
  ctx.restore()
}

function cell (ctx, entry, layout) {
  const { x, y, w, h, rank, cost, lines, textWidth, current, discount, primary, secondary, color, secondaryColor } = entry
  const { annual, live, accent } = layout
  const mid = y + h / 2
  const left = x + (rank ? 36 : 0)
  const size = annual ? 14 : 15
  box(ctx, x, y + h - 1, w, 1, line)
  if (entry.divider) box(ctx, x + w + 13, y + h * 0.2, 1, h * 0.6, line)
  if (rank) text(ctx, rank, x, mid, 17, accent, 34, 'Bold')
  const start = mid - (lines.length - 1) * 10 - (annual ? 0 : 10)
  lines.forEach((line, i) => fit(ctx, line, left, start + i * 20, size, white, textWidth))
  if (!annual) {
    const cy = start + lines.length * 20 + 3
    const first = fit(ctx, primary + (live ? ' 在线' : ''), left, cy, 12, color, textWidth * 0.54, 'MiSans')
    fit(ctx, secondary, left + first + 8, cy, 12, secondaryColor || dim, textWidth - first - 8, 'MiSans')
  }
  right(ctx, current, x + w, mid - (discount ? 10 : 0), size, white, cost, 'Bold')
  if (discount) right(ctx, discount, x + w, mid + 13, 12, green, cost, 'Bold')
}

export async function render (layout, signal) {
  if (!canvasPKG) return Config.tips.makeImageFailedTips
  const { width, height, scale, annual, hero, surface, background } = layout
  const { canvas, ctx } = createCanvas(Math.ceil(width * scale), Math.ceil(height * scale))
  ctx.scale(scale, scale)
  ctx.textBaseline = 'middle'
  ctx.imageSmoothingQuality = 'high'
  box(ctx, 0, 0, width, height, gradient(ctx, width, height, [[0, surface], [0.53, background], [1, background]]))
  for (const { label, detail, color, y } of layout.headings) {
    if (annual) icon(ctx, 'crown', 26, y - 11, 22, color)
    const x = annual ? 60 : 26
    const start = x + text(ctx, label, x, y, 18, color, 300, 'Bold') + 12
    const end = width - 38 - right(ctx, detail, width - 26, y, 13, dim, 380)
    box(ctx, start, y, end - start, 1, color + '55')
  }
  for (const entry of layout.cells) cell(ctx, entry, layout)
  text(ctx, 'steam-plugin', 26, height - 28, 13, dim, 180, 'Bold')
  right(ctx, layout.footer, width - 26, height - 28, 13, dim, 650)
  const slots = layout.cards.map(card => ({ card, source: card.image, fallback: card.fallback }))
  if (hero) slots.unshift({ source: hero.hero || hero.image, fallback: hero.image })
  else header(ctx, layout)
  await drawImages(ctx, slots, (ctx, image, { card }) => {
    if (card) tile(ctx, card, image, layout.live)
    else header(ctx, layout, image)
  }, signal)
  return toImage(canvas)
}
