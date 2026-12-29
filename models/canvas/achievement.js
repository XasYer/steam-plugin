import palette from '../../resources/push/palette.cjs'
import { canvasPKG, createCanvas, drawImages, toImage } from './canvas.js'
import { box, fit, photo, steamMark } from './drawing.js'

function mix (a, b, amount) {
  const rgb = [1, 3, 5].map(i => {
    const x = parseInt(a.slice(i, i + 2), 16)
    const y = parseInt(b.slice(i, i + 2), 16)
    return Math.round(x + (y - x) * amount).toString(16).padStart(2, '0')
  })
  return '#' + rgb.join('')
}

function gradient (ctx, x1, y1, x2, y2, stops) {
  const fill = ctx.createLinearGradient(x1, y1, x2, y2)
  for (const [pos, color] of stops) fill.addColorStop(pos, color)
  return fill
}

function stroke (ctx, path, x, y, size, color, weight = 2) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size / 24, size / 24)
  ctx.strokeStyle = color
  ctx.lineWidth = weight
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.stroke(new canvasPKG.Path2D(path))
  ctx.restore()
}

function thumbnail (ctx, image, { x, y, size, badge, card }) {
  const tone = card && palette(image, true, canvasPKG.createCanvas, true)
  if (tone) {
    const fill = gradient(ctx, card.x, card.y, card.x + card.w, card.y + card.h, [[0, tone.bg + '62'], [0.82, tone.bg + '00']])
    box(ctx, card.x, card.y, card.w, card.h, fill, 16)
  }
  ctx.save()
  if (badge === 'lock') {
    ctx.filter = 'grayscale(1)'
    ctx.globalAlpha = 0.74
  }
  photo(ctx, image, { x, y, w: size, h: size, r: size * 0.19 })
  ctx.restore()
}

// 图标解码后就地绘制，封面和主题色最后从底层补齐，慢封面不阻塞其他图片的下载。
function backdrop (ctx, layout, hero, bg, sheet) {
  const { width, height } = layout
  ctx.save()
  ctx.globalCompositeOperation = 'destination-over'
  for (const { x, y, w, h } of layout.cards) box(ctx, x, y, w, h, sheet, 16)
  const strip = gradient(ctx, 36, 262, width - 36, 412, [[0, mix(sheet, bg, 0.23)], [1, sheet]])
  box(ctx, 36, 262, width - 72, 150, strip, 23)
  box(ctx, 0, 0, width, 323, gradient(ctx, 0, 0, width, 0, [[0, '#0b101df2'], [0.3, '#090e1dbd'], [0.65, '#090e1d00']]))
  box(ctx, 0, 0, width, 323, gradient(ctx, 0, 323, 0, 145, [[0, '#10131e99'], [1, '#10131e00']]))
  if (hero) photo(ctx, hero, { x: 0, y: 0, w: width, h: 323 })
  const page = gradient(ctx, 0, 0, width * 0.55, height, [[0, mix('#111728', bg, 0.42)], [0.46, mix('#10131e', bg, 0.17)]])
  box(ctx, 0, 0, width, height, page)
  ctx.restore()
  steamMark(ctx, 42, 37, layout.accent, '#172130', 32)
  for (const x of layout.dividers) box(ctx, x, 305, 1, 64, '#ffffff24')
  box(ctx, 36, height - 65, width - 72, 1, '#ffffff21')
}

function progress (ctx, { ratio, text }, accent, sheet) {
  ctx.save()
  box(ctx, 63, 290, 94, 94, ratio === 1 ? accent : '#ffffff19', 47)
  box(ctx, 71, 298, 78, 78, sheet, 39)
  if (ratio > 0 && ratio < 1) {
    ctx.lineWidth = 8
    ctx.strokeStyle = accent
    ctx.beginPath()
    ctx.arc(110, 337, 43, -Math.PI / 2, Math.PI * (ratio * 2 - 0.5))
    ctx.stroke()
  }
  ctx.textAlign = 'center'
  fit(ctx, text, 110, 337, 22, accent, 75)
  ctx.restore()
}

export async function render (layout, signal) {
  const { width, height, scale } = layout
  const { ctx, canvas } = createCanvas(Math.ceil(width * scale), Math.ceil(height * scale))
  ctx.scale(scale, scale)
  ctx.textBaseline = 'middle'
  ctx.imageSmoothingQuality = 'high'
  let hero
  const header = { source: layout.hero, fallback: layout.fallback }
  await drawImages(ctx, [header, ...layout.images], (ctx, image, slot) => {
    if (slot === header) hero = image
    else thumbnail(ctx, image, slot)
  }, signal)
  const { bg = '#243a57', accent = '#b6dfff' } = palette(hero, true, canvasPKG.createCanvas, true) || {}
  const sheet = mix('#1a2030', bg, 0.17)
  const color = value => value === 'accent' ? accent : value
  backdrop(ctx, { ...layout, accent }, hero, bg, sheet)
  if (layout.ring) progress(ctx, layout.ring, accent, sheet)
  for (const { x, y, size, badge, path } of layout.images) {
    if (!badge) continue
    const left = x + size - 19
    const top = y + size - 19
    box(ctx, left, top, 24, 24, sheet, 12)
    box(ctx, left + 3, top + 3, 18, 18, badge === 'check' ? accent : '#b0b8c5', 9)
    stroke(ctx, path, left + 5, top + 5, 14, '#10131e', 3)
  }
  for (const bar of layout.bars) {
    box(ctx, bar.x, bar.y, bar.w, 6, '#ffffff19', 3)
    if (bar.filled) box(ctx, bar.x, bar.y, bar.filled, 6, color(bar.color), 3)
  }
  for (const m of layout.marks) stroke(ctx, m.path, m.x, m.y, m.size, color(m.color))
  for (const t of layout.labels) {
    ctx.textAlign = t.align
    const x = t.x + (t.align === 'right' ? t.w : t.align === 'center' ? t.w / 2 : 0)
    fit(ctx, t.value, x, t.y, t.size, color(t.color), t.w, t.bold ? 'Bold' : 'MiSans')
  }
  return toImage(canvas)
}
