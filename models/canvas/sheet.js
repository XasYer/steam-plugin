import { createCanvas, drawImages, toImage } from './canvas.js'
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
    for (const place of slot.places) {
      if (place.pixel && !image) continue
      ctx.imageSmoothingEnabled = !place.pixel
      photo(ctx, image, place)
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
