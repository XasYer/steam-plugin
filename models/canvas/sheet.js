import palette from '../../resources/push/palette.cjs'
import { canvasPKG, createCanvas, drawImages, toImage } from './canvas.js'
import { box, photo, text, icon, steamMark } from './drawing.js'

function drawRect (ctx, { x, y, w, h, color, r }) {
  if (!color.from) return box(ctx, x, y, w, h, color, r)
  const gradient = ctx.createLinearGradient(x, y, color.vertical ? x : x + w, color.vertical ? y + h : y)
  gradient.addColorStop(0, color.from)
  gradient.addColorStop(1, color.to)
  box(ctx, x, y, w, h, gradient, r)
}

function drawLabel (ctx, { label, x, y, w, size, color, bold, align, min }) {
  const font = bold ? 'Bold' : 'MiSans'
  if (min < size) {
    ctx.font = size + 'px ' + font
    size = Math.max(min, Math.min(size, (w - 2) * size / ctx.measureText(label).width))
  }
  ctx.textAlign = align
  const left = x + (align === 'right' ? w : align === 'center' ? w / 2 : 0)
  text(ctx, label, left, y, size, color, w, font)
}

// 横幅从右向左融入底色，普通封面从上往下。色板和浏览器共用推送的取色算法。
function drawCover (ctx, image, { x, y, w, h, r, cover, art }, bg) {
  ctx.save()
  box(ctx, x, y, w, h, bg, r)
  ctx.clip()
  const side = cover === 'right'
  const left = side ? x + w - art : x
  const top = side ? y : y + art * 0.8
  photo(ctx, image, { x: left, y, w: side ? art : w, h: side ? h : art })
  const fade = side
    ? ctx.createLinearGradient(left, y, left + art * 0.34, y)
    : ctx.createLinearGradient(x, top, x, y + art)
  fade.addColorStop(0, side ? bg : bg + '00')
  fade.addColorStop(1, side ? bg + '00' : bg)
  box(ctx, left - 1, top, side ? art + 1 : w + 1, side ? h : art * 0.2 + 1, fade)
  ctx.restore()
}

export async function render (layout, signal) {
  const { width, height, background, scale, panels, images, items } = layout
  const { canvas, ctx } = createCanvas(Math.ceil(width * scale), Math.ceil(height * scale))
  ctx.scale(scale, scale)
  ctx.textBaseline = 'middle'
  ctx.imageSmoothingQuality = 'high'
  box(ctx, 0, 0, width, height, background)
  for (const panel of panels) drawRect(ctx, panel)

  // 同一头像或封面只解码一次，加载结束后立即填充所有位置。
  const slots = new Map()
  for (const item of images) {
    const { source, fallback } = item
    const key = JSON.stringify([source, fallback])
    if (!slots.has(key)) slots.set(key, { source, fallback, places: [] })
    slots.get(key).places.push(item)
  }
  await drawImages(ctx, [...slots.values()], (ctx, image, slot) => {
    let bg
    for (const place of slot.places) {
      if (place.pixel && !image) continue
      ctx.imageSmoothingEnabled = !place.pixel
      if (place.cover) {
        bg ??= palette(image, true, canvasPKG.createCanvas, true)?.bg || '#203849'
        drawCover(ctx, image, place, bg)
      } else photo(ctx, image, place)
    }
  }, signal)
  ctx.imageSmoothingEnabled = true
  for (const item of items) {
    const { kind, name, x, y, size, color } = item
    if (kind === 'text') drawLabel(ctx, item)
    else if (kind === 'rect') drawRect(ctx, item)
    else if (kind === 'steam') steamMark(ctx, x, y, color, item.base, size)
    else icon(ctx, name, x, y, size, color)
  }
  return toImage(canvas)
}
