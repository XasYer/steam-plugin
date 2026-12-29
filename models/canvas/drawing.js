import { canvasPKG } from './canvas.js'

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

const paths = {
  crown: 'M3 7l4.5 4L12 4l4.5 7L21 7l-2.5 10h-13zM6 20h12',
  monitor: 'M2 4h20v13H2zM8 21h8M12 17v4',
  language: 'M2 5h12m-6-3v3M4 8c1 4 4 7 8 8M12 5c-1 5-4 10-10 12m10 4 5-12 5 12m-8-4h6',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0a7.5 7.5 0 1 1 15 0M16 16l5.4 5.4',
  check: 'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M7.7 12l2.9 3 5.8-6',
  like: 'M7 10v11H3V10zM7 10l4-5 1-3c2 0 3 1.5 3 3l-1 4h5a2 2 0 0 1 2 2.4l-1.6 7.9a2 2 0 0 1-2 1.7H7',
  tag: 'M3 4a1 1 0 0 1 1-1h8l9 9a1.5 1.5 0 0 1 0 2l-7 7a1.5 1.5 0 0 1-2 0l-9-9zM8 8h.1',
  reduction: 'M2 5l8 8 4-4 8 9m-7 0h7v-7',
  heart: 'M12 21C7 16.6 2 13 2 7.9A5.3 5.3 0 0 1 12 5.5a5.3 5.3 0 0 1 10 2.4C22 13 17 16.6 12 21Z',
  sort: 'M3 5h11M3 11h7M3 17h4M18 5v15m-4-4 4 4 4-4',
  group: 'M3 21V19Q3 14 8.5 14Q14 14 14 19V21M15 14Q21 14 21 19V20M8.5 3A4 4 0 1 1 8.49 3M15 3Q19 3 19 7Q19 11 15 11',
  playing: 'M8 5Q4 4 3 9L1.6 16Q1.2 20 4 20Q5 20 8 16H16Q19 20 20 20Q23 20 22.4 16L21 9Q20 4 16 5ZM5.5 10.8H10.5M8 8.3V13.3M15.3 11.8h.2M18 9.2h.2',
  away: 'M21 15A9.5 9.5 0 0 1 9 3A9.5 9.5 0 1 0 21 15Z',
  other: 'M4 12h2M11 12h2M18 12h2',
  pin: 'M20 10C20 16 12 22 12 22S4 16 4 10A8 8 0 1 1 20 10ZM15 10A3 3 0 1 1 9 10A3 3 0 1 1 15 10Z',
  clock: 'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12ZM12 6V12L16 14',
  friend: 'M16 21V19Q16 15 12 15H6Q2 15 2 19V21M13 7A4 4 0 1 1 5 7A4 4 0 1 1 13 7ZM16 10H23M19.5 6.5V13.5',
  calendar: 'M3 6Q3 4 5 4H19Q21 4 21 6V19Q21 21 19 21H5Q3 21 3 19ZM3 10H21M8 2V6M16 2V6M8 15H10',
  play: 'M6 4L20 12L6 20Z'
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
