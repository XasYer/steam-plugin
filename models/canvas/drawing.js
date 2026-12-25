import { canvasPKG } from './canvas.js'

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
