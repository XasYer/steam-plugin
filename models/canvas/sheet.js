import { Config } from '#components'
import { sheetLayout } from '../pictures/sheet.js'
import palette from '../../resources/push/palette.cjs'
import { canvasPKG, drawImages, renderCanvas } from './canvas.js'
import { box, photo, text, icon, steamMark } from './drawing.js'

function drawRect (ctx, { x, y, w, h, color, r }) {
  if (!color.from) return box(ctx, x, y, w, h, color, r)
  const gradient = ctx.createLinearGradient(x, y, color.vertical ? x : x + w, color.vertical ? y + h : y)
  gradient.addColorStop(0, color.from)
  gradient.addColorStop(1, color.to)
  box(ctx, x, y, w, h, gradient, r)
}

function drawLabel (ctx, { label, x, y, w, size, color, bold, align, min, strike }) {
  const font = bold ? 'Bold' : 'MiSans'
  if (min < size) {
    ctx.font = size + 'px ' + font
    size = Math.max(min, Math.min(size, (w - 2) * size / ctx.measureText(label).width))
  }
  ctx.textAlign = align
  const left = x + (align === 'right' ? w : align === 'center' ? w / 2 : 0)
  const used = text(ctx, label, left, y, size, color, w, font)
  if (strike) box(ctx, left - (align === 'right' ? used : align === 'center' ? used / 2 : 0), y, used, 1.2, color)
}

function drawRing (ctx, { x, y, size, rate, color, track, stroke }) {
  ctx.save()
  ctx.lineWidth = stroke
  for (const [value, paint] of [[100, track], [rate, color]]) {
    if (!value) continue
    ctx.strokeStyle = paint
    ctx.beginPath()
    ctx.arc(x + size / 2, y + size / 2, (size - stroke) / 2, -Math.PI / 2, (value / 50 - 0.5) * Math.PI)
    ctx.stroke()
  }
  ctx.restore()
}

// 横幅从右向左融入底色，普通封面从上往下。色板和浏览器共用推送的取色算法。
function drawCover (ctx, image, place, bg) {
  const { x, y, w, h, r, cover, art } = place
  ctx.save()
  box(ctx, x, y, w, h, bg, r)
  ctx.clip()
  if (cover === 'thumb') {
    const slot = place.inset
    photo(ctx, image, { x: x + slot.x, y: y + slot.y, w: slot.w, h: slot.h, r: slot.r })
    ctx.restore()
    return
  }
  const side = cover === 'right'
  const left = side ? x + w - art : x
  const top = side ? y : y + art * 0.8
  const artW = side ? art : w
  const artH = side ? h : art
  if (place.paper && !image) {
    const size = Math.min(artW, artH) * 0.48
    box(ctx, left, y, artW, artH, '#f4dbab')
    steamMark(ctx, left + (artW - size) / 2, y + (artH - size) / 2, '#a87c4d', '#f4dbab', size)
  } else photo(ctx, image, { x: left, y, w: artW, h: artH })
  const fade = side
    ? ctx.createLinearGradient(left, y, left + art * (place.paper ? 0.4 : 0.34), y)
    : ctx.createLinearGradient(x, top, x, y + art)
  fade.addColorStop(0, side ? bg : bg + '00')
  if (side && place.paper) fade.addColorStop(0.28, bg)
  fade.addColorStop(1, side ? bg + '00' : bg)
  box(ctx, left - 1, top, side ? art + 1 : w + 1, side ? h : art * 0.2 + 1, fade)
  ctx.restore()
}

// 没有竖版海报时完整保留横幅，并在下方标明游戏名。
function drawPoster (ctx, image, place) {
  if (image && image.height > image.width) return photo(ctx, image, place)
  const { x, y, w, h, r, title, font } = place
  ctx.save()
  box(ctx, x, y, w, h, '#f4dbab', r)
  ctx.clip()
  const height = image ? w * image.height / image.width : h * 0.39
  photo(ctx, image, { x, y: y + (h - height) / 2, w, h: height })
  drawLabel(ctx, { label: title, x: x + w * 0.06, y: y + h * 0.77, w: w * 0.88, size: font, color: '#302e30', bold: true, align: 'center', min: 14 })
  ctx.restore()
}

// 保留各页面直接渲染的调用方式，使用传入布局的缩放比例并限制最终像素数。
export async function renderManual (page, scale, signal) {
  if (!canvasPKG) return Config.tips.makeImageFailedTips
  return render(sheetLayout(page, scale * 100), signal)
}

export async function render (layout, signal) {
  const { width, height, scale } = layout
  const w = Math.max(1, Math.round(width * scale))
  const h = Math.max(1, Math.round(height * scale))
  return renderCanvas(w, h, ctx => {
    // 按最终像素边界映射纸面，避免非整数缩放时边缘残留透明像素，转 JPEG 后变黑。
    ctx.scale(w / width, h / height)
    return paintSheet(ctx, layout, signal)
  })
}

function drawPicture (ctx, image, place, fills) {
  if ((place.sticker || place.pixel) && !image) return
  ctx.imageSmoothingEnabled = !place.pixel
  if (place.cover) {
    const style = place.paper ? 'paper' : 'tile'
    const bg = fills[style] ??= palette(image, true, canvasPKG.createCanvas, place.paper ? 'paper' : true)?.bg ||
      (place.paper ? '#f4ebd8' : '#203849')
    drawCover(ctx, image, place, bg)
  } else if (place.poster) drawPoster(ctx, image, place)
  else if (place.locked) {
    ctx.save()
    ctx.filter = 'grayscale(1)'
    ctx.globalAlpha = 0.74
    photo(ctx, image, place)
    ctx.restore()
  } else photo(ctx, image, place)
}

async function paintImages (ctx, images, signal) {
  // 同一头像或封面只解码一次，加载结束后立即填充所有位置。
  const slots = new Map()
  const stickers = []
  for (const item of images) {
    const { source, fallback } = item
    const key = JSON.stringify([source, fallback])
    if (!slots.has(key)) slots.set(key, { source, fallback, places: [] })
    slots.get(key).places.push(item)
    if (item.sticker) stickers.push({ source: item.sticker, place: item })
  }
  // 猫咪和场景共享并发队列，先加载好的贴图留到背景绘制完成后再画。
  await drawImages(ctx, [...slots.values(), ...stickers], (ctx, image, slot) => {
    if (slot.place) {
      slot.image = image
      return
    }
    const fills = {}
    for (const place of slot.places) drawPicture(ctx, image, place, fills)
  }, signal)
  ctx.imageSmoothingEnabled = true
  for (const { image, place } of stickers) {
    if (image) photo(ctx, image, place)
  }
}

// 名片还需叠加头像、动态背景和二维码，先绘制手册底图，避免中途编码。
export async function paintSheet (ctx, layout, signal) {
  const { width, height, background, panels, images, items } = layout
  ctx.textBaseline = 'middle'
  ctx.imageSmoothingQuality = 'high'
  box(ctx, 0, 0, width, height, background)
  for (const panel of panels) drawRect(ctx, panel)
  await paintImages(ctx, images, signal)
  for (const item of items) {
    const { kind, name, x, y, size, color } = item
    if (kind === 'text') drawLabel(ctx, item)
    else if (kind === 'rect') drawRect(ctx, item)
    else if (kind === 'ring') drawRing(ctx, item)
    else if (kind === 'steam') steamMark(ctx, x, y, color, item.base, size)
    else icon(ctx, name, x, y, size, color)
  }
}
