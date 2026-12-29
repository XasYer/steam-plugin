import { Config } from '#components'
import palette from '../../resources/push/palette.cjs'
import { canvasPKG, createCanvas, drawImages, toImage } from './canvas.js'
import { box, fit, icon, photo, steamMark } from './drawing.js'

const white = '#f8fbff'
const dim = '#c3d2df'

function gradient (ctx, w, h, stops) {
  const fill = ctx.createLinearGradient(0, 0, w, h)
  for (const [position, color] of stops) fill.addColorStop(position, color)
  return fill
}

function right (ctx, value, x, y, size, color, room, font = 'MiSans') {
  ctx.textAlign = 'right'
  const width = fit(ctx, value, x, y, size, color, room, font)
  ctx.textAlign = 'left'
  return width
}

function frame (ctx, layout) {
  const { width, height, surface, background, accent, title, subtitle, summary, detail, slots } = layout
  box(ctx, 0, 0, width, height, gradient(ctx, width, height, [[0, surface], [0.55, background]]))
  steamMark(ctx, 34, 31, accent, '#172f35', 52)
  fit(ctx, title, 101, 46, 34, white, 440)
  fit(ctx, subtitle, 101, 77, 14, accent, 440)
  right(ctx, summary, width - 34, 45, 19, white, 445, 'Bold')
  right(ctx, detail, width - 34, 73, 15, dim, 460)
  for (const group of layout.headings) {
    const x = 48 + fit(ctx, group.label, 34, group.y, 22, white, 380)
    const end = width - 48 - right(ctx, group.detail, width - 34, group.y, 15, dim, 460)
    box(ctx, x, group.y, end - x, 1, group.accent + '55')
  }
  slots.forEach(({ y, time, note }, i) => {
    if (slots[i + 1]) box(ctx, 43, y + 20, 2, slots[i + 1].y - y, '#73ccb058')
    box(ctx, 33, y + 10, 21, 21, '#97f8dd20', 11)
    box(ctx, 38, y + 15, 11, 11, accent, 6)
    fit(ctx, time, 62, y + 20, 25, accent, 111)
    fit(ctx, note, 62, y + 49, 14, dim, 111, 'MiSans')
  })
  box(ctx, 34, height - 60, width - 68, 1, '#ffffff20')
  fit(ctx, 'steam-plugin', 34, height - 30, 14, dim, 180)
  right(ctx, layout.footer, width - 34, height - 30, 14, dim, 700)
}

function drawLabel (ctx, t) {
  const { x, y, w, size, color, fill, align = 'left' } = t
  const h = size * 1.22 + 10
  if (fill) box(ctx, x, y - h / 2, w, h, fill, 6)
  const start = x + (align === 'right' ? w : align === 'center' ? w / 2 : 0)
  ctx.textAlign = align
  const used = fit(ctx, t.value, start, y, size, color, w - (fill ? 8 : 0), t.bold ? 'Bold' : 'MiSans')
  if (t.strike) box(ctx, x, y, used, 1, color)
}

function drawRing (ctx, { x, y, size, rate, color }) {
  const cx = x + size / 2
  const cy = y + size / 2
  box(ctx, x - 3, y - 3, size + 6, size + 6, '#211e29', size)
  ctx.lineWidth = 4
  for (const [amount, stroke] of [[100, '#ffffff28'], [rate, color]]) {
    ctx.strokeStyle = stroke
    ctx.beginPath()
    ctx.arc(cx, cy, size / 2 - 2, -Math.PI / 2, Math.PI * (amount / 50 - 0.5))
    ctx.stroke()
  }
  ctx.textAlign = 'center'
  fit(ctx, rate + '%', cx, cy, 16, color, size - 12)
}

function drawCard (ctx, image, { card }) {
  const { x, y, w, h, art, role } = card
  const bg = palette(image, true, canvasPKG.createCanvas, true)?.bg || '#254159'
  ctx.save()
  ctx.translate(x, y)
  ctx.beginPath()
  ctx.roundRect(0, 0, w, h, role === 'tile' || role === 'horizontal' ? 14 : 20)
  ctx.clip()
  box(ctx, 0, 0, w, h, bg)
  box(ctx, 0, 0, w, h, gradient(ctx, w, h, [[0, '#0e192b00'], [1, '#0e192b68']]))
  photo(ctx, image, { ...art, r: role === 'horizontal' ? 7 : 0 })
  if (role === 'tile') {
    box(ctx, 0, 0, w, art.h, gradient(ctx, 0, art.h, [[0.81, bg + '00'], [1, bg]]))
  } else if (role === 'spread') {
    box(ctx, 0, 0, w, h, gradient(ctx, 0, h, [[0.3, '#10142400'], [0.48, '#1014245e'], [0.82, bg]]))
  } else if (role !== 'horizontal') {
    const stops = role === 'hot'
      ? [[0, '#211b20'], [0.32, '#2a1e21'], [0.47, '#261d2390'], [0.69, '#261d2300']]
      : [[0, '#101e2b'], [0.21, '#112333'], [0.41, '#1220329c'], [0.64, '#12203200']]
    box(ctx, 0, 0, w, h, gradient(ctx, w, 0, stops))
  }
  if (card.rule) box(ctx, 14, card.rule, w - 28, 1, '#ffffff25')
  if (card.priceBox) box(ctx, w - 332, h - 82, 306, 58, '#161116db', 12)
  if (card.ring) drawRing(ctx, card.ring)
  for (const i of card.icons) icon(ctx, i.name, i.x, i.y - i.size / 2, i.size, i.color)
  for (const t of card.labels) drawLabel(ctx, t)
  ctx.restore()
}

export async function render (layout, signal) {
  if (!canvasPKG) return Config.tips.makeImageFailedTips
  const { width, height, scale } = layout
  const { canvas, ctx } = createCanvas(Math.ceil(width * scale), Math.ceil(height * scale))
  ctx.scale(scale, scale)
  ctx.textBaseline = 'middle'
  ctx.imageSmoothingQuality = 'high'
  frame(ctx, layout)
  const slots = layout.cards.map(card => ({ card, source: card.image, fallback: card.fallback }))
  await drawImages(ctx, slots, drawCard, signal)
  return toImage(canvas)
}
