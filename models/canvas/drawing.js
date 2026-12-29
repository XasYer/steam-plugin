import { canvasPKG } from './canvas.js'
import { paths } from '../pictures/icons.js'

export function box (ctx, x, y, w, h, color, radius = 0) {
  ctx.fillStyle = color
  if (!radius) return ctx.fillRect(x, y, w, h)
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, radius)
  ctx.fill()
}

export function photo (ctx, image, { x, y, w, h, r = 0, alignX = 0.5, alignY = 0.5 }) {
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.clip()
  if (image) {
    const k = Math.max(w / image.width, h / image.height)
    const sw = w / k
    const sh = h / k
    ctx.drawImage(image, (image.width - sw) * alignX, (image.height - sh) * alignY, sw, sh, x, y, w, h)
  } else {
    box(ctx, x, y, w, h, '#254159')
    const size = Math.min(w, h) * 0.56
    steamMark(ctx, x + (w - size) / 2, y + (h - size) / 2, '#89abc5', '#254159', size)
  }
  ctx.restore()
}

export function avatar (ctx, image, x, y, size, border, radius = size / 2) {
  box(ctx, x - 2, y - 2, size + 4, size + 4, border, radius + 2)
  photo(ctx, image, { x, y, w: size, h: size, r: radius })
}

export function statusDot (ctx, x, y, color, border, radius = 7, gap = 3) {
  const outer = radius + gap
  box(ctx, x - outer, y - outer, outer * 2, outer * 2, border, outer)
  box(ctx, x - radius, y - radius, radius * 2, radius * 2, color, radius)
}

export function bars (ctx, x, y, color) {
  const heights = [9, 19, 14, 23, 11]
  heights.forEach((h, i) => box(ctx, x + i * 5.5, y - h / 2, 3.2, h, color, 2))
}

// 在给定宽度内完整显示金额和已经断行的文本。
export function fit (ctx, value, x, y, size, color, limit, font = 'Bold') {
  ctx.font = `${size}px ${font}`
  ctx.fillStyle = color
  ctx.fillText(value, x, y, limit)
  return Math.min(limit, ctx.measureText(value).width)
}

export function text (ctx, value, x, y, size, color, width, font = 'MiSans') {
  ctx.font = `${size}px ${font}`
  ctx.fillStyle = color
  let str = String(value)
  if (width && ctx.measureText(str).width > width) {
    const chars = Array.from(str)
    while (chars.length && ctx.measureText(chars.join('') + '…').width > width) chars.pop()
    str = chars.join('') + '…'
  }
  ctx.fillText(str, x, y)
  return ctx.measureText(str).width
}

export function steamMark (ctx, x, y, foreground, background, size = 38) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size / 38, size / 38)
  ctx.fillStyle = foreground
  ctx.beginPath()
  ctx.arc(19, 19, 19, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = background
  ctx.fill(new canvasPKG.Path2D('M0 20L9 24A6 6 0 0 1 14 22L18 15A7.6 7.6 0 1 1 26 21L19 26A6 6 0 0 1 8 30L2 27Z'))
  ctx.fillStyle = foreground
  for (const [cx, cy, r] of [[25.5, 13.5, 5], [13.4, 28, 4.5]]) {
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = background
  ctx.beginPath()
  ctx.arc(25.5, 13.5, 3.7, 0, Math.PI * 2)
  ctx.fill()
  ctx.fill(new canvasPKG.Path2D('M6 23L15 25A3.4 3.4 0 1 1 12 31L6 28Z'))
  ctx.restore()
}

export function icon (ctx, name, x, y, size, color) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size / 24, size / 24)
  ctx.lineWidth = 2
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.strokeStyle = color
  ctx.stroke(new canvasPKG.Path2D(paths[name]))
  ctx.restore()
}
