import { Config } from '#components'
import palette from '../../resources/push/palette.cjs'
import { canvasPKG, createCanvas, drawImages, toImage } from './canvas.js'
import { avatar, box, icon, photo, steamMark, text } from './drawing.js'

const white = '#f4fbf9'
const dim = '#adc0c6'
const mint = '#82efd1'

// 价格不可截断，金额较长时只压缩数字所在的区域。
function fit (ctx, value, x, y, size, color, limit, font = 'Bold') {
  ctx.font = `${size}px ${font}`
  ctx.fillStyle = color
  ctx.fillText(value, x, y, limit)
  return Math.min(limit, ctx.measureText(value).width)
}

function header (ctx, data, layout) {
  const { width, height, sectionTop, sales, savings } = layout
  const background = ctx.createLinearGradient(0, 0, width, height)
  background.addColorStop(0, '#1b353a')
  background.addColorStop(0.49, '#11232a')
  background.addColorStop(1, '#182a30')
  box(ctx, 0, 0, width, height, background)
  steamMark(ctx, 24, 30, white, '#172f35', 40)
  text(ctx, '愿望单', 76, 50, 32, white, 200, 'Bold')
  ctx.textAlign = 'right'
  text(ctx, data.username, width - 90, 38, 20, white, width / 2, 'Bold')
  text(ctx, layout.subtitle, width - 90, 64, 15, dim, width / 2)
  text(ctx, 'steam-plugin · ' + data.time, width - 24, height - 24, 14, dim)
  let right = width - 24
  if (sales) {
    right -= text(ctx, ' 款特惠', right, 110, 15, dim)
    right -= text(ctx, sales, right, 110, 18, mint, 80, 'Bold') + 15
    box(ctx, right, 99, 1, 22, '#345058')
    right -= 15
  }
  right -= text(ctx, layout.countLabel, right, 110, 15, dim)
  ctx.textAlign = 'left'
  let x = 34 + text(ctx, layout.subtotal, 24, 110, 16, dim)
  x += fit(ctx, layout.amount, x, 110, 32, white, width * 0.28) + 10
  if (savings) {
    ctx.font = '16px Bold'
    const w = Math.min(right - x - 12, ctx.measureText(savings).width + 44)
    box(ctx, x, 94, w, 32, '#204344', 7)
    icon(ctx, 'reduction', x + 10, 101, 18, mint)
    fit(ctx, savings, x + 34, 110, 16, mint, w - 44)
  }
  if (sectionTop) {
    const y = sectionTop + 27
    icon(ctx, 'heart', 24, y - 9, 18, mint)
    text(ctx, '其他心愿', 49, y, 18, white, 80, 'Bold')
    text(ctx, layout.remaining + ' 款', 129, y, 14, dim)
    icon(ctx, 'sort', width - 133, y - 9, 18, dim)
    text(ctx, '最近加入优先', width - 108, y, 14, dim)
  }
  text(ctx, layout.note, 24, height - 24, 14, dim, width - 320)
}

function prices (ctx, card, tone) {
  const { hero, height, width, discount, current, original } = card
  const y = height - (hero ? 72 : 24)
  let x = hero ? 25 : 12
  const right = hero ? x + width * 0.42 : width - 12
  if (discount) {
    const size = hero ? 17 : 14
    const h = hero ? 28 : 23
    ctx.font = `${size}px Bold`
    const w = ctx.measureText(discount).width + 12
    box(ctx, x, y - h / 2, w, h, hero ? tone.accent : '#b4f395', 5)
    text(ctx, discount, x + 6, y, size, hero ? tone.bg : '#133713', w, 'Bold')
    x += w + (hero ? 11 : 6)
  } else if (card.regular) {
    x += text(ctx, '原价', x, y, 13, tone.muted) + 6
  }
  const max = right - x
  if (hero) x += fit(ctx, current, x, y, 29, white, max * 0.65) + 11
  if (original) {
    const w = fit(ctx, original, x, y, hero ? 15 : 12, tone.muted, (hero ? right - x : max * 0.42), 'MiSans')
    box(ctx, x, y, w, 1, tone.muted)
    x += w + 6
  }
  if (!hero) {
    ctx.textAlign = 'right'
    fit(ctx, current, right, y, 20, white, right - x)
    ctx.textAlign = 'left'
  }
}

function drawCard (ctx, image, card, coverHeight) {
  const { hero, height, width, title } = card
  const tone = palette(image, true, canvasPKG.createCanvas, true) || { bg: '#203849', accent: mint, muted: dim }
  ctx.save()
  ctx.translate(card.left, card.top)
  box(ctx, 0, 0, width, height, tone.bg, hero ? 17 : 13)
  ctx.clip()
  if (hero) {
    const shade = ctx.createLinearGradient(0, 0, width * 0.47, height * 0.4)
    shade.addColorStop(0, '#0b18208c')
    shade.addColorStop(1, '#0b182000')
    box(ctx, 0, 0, width, height, shade)
    photo(ctx, image, { x: width * 0.38, y: 0, w: width * 0.62, h: height })
    const fade = ctx.createLinearGradient(width * 0.38, 0, width * 0.58, 0)
    fade.addColorStop(0, tone.bg)
    fade.addColorStop(1, tone.bg + '00')
    box(ctx, width * 0.38 - 1, 0, width * 0.21, height, fade)
    icon(ctx, 'tag', 25, 23, 18, tone.accent)
    text(ctx, '立省最多', 49, 32, 16, tone.accent, 70, 'Bold')
    box(ctx, 124, 22, 1, 20, tone.accent)
    fit(ctx, card.saving, 136, 32, 16, tone.accent, width * 0.3)
  } else {
    box(ctx, 0, 0, width, height, '#11232a42')
    photo(ctx, image, { x: 0, y: 0, w: width, h: coverHeight })
    const fade = ctx.createLinearGradient(0, coverHeight * 0.84, 0, coverHeight)
    fade.addColorStop(0, tone.bg + '00')
    fade.addColorStop(1, tone.bg)
    box(ctx, 0, coverHeight * 0.84, width, coverHeight * 0.16, fade)
  }
  const x = hero ? 25 : 12
  const center = hero ? (height - 46) / 2 : (height + coverHeight - 58) / 2
  for (const [i, line] of title.lines.entries()) {
    const y = center + (i - (title.lines.length - 1) / 2) * title.size * 1.24
    fit(ctx, line, x, y, title.size, white, hero ? width * 0.42 : width - 24)
  }
  const y = height - (hero ? 31 : 52)
  const size = hero ? 15 : 12
  const dateWidth = text(ctx, card.date, x, y, size, tone.muted)
  if (!hero) ctx.textAlign = 'right'
  text(ctx, 'AppID ' + card.appid, hero ? x + dateWidth + 18 : width - x, y, size, tone.muted)
  ctx.textAlign = 'left'
  prices(ctx, card, tone)
  ctx.restore()
}

export async function render (data, layout) {
  if (!canvasPKG) return Config.tips.makeImageFailedTips
  const { width, height, scale, cards } = layout
  const { canvas, ctx } = createCanvas(Math.ceil(width * scale), Math.ceil(height * scale))
  ctx.scale(scale, scale)
  ctx.textBaseline = 'middle'
  ctx.imageSmoothingQuality = 'high'
  header(ctx, data, layout)
  const slots = [{ source: data.avatar }, ...cards.map(card => ({ source: card.image, card }))]
  await drawImages(ctx, slots, (ctx, image, { card }) => {
    if (card) drawCard(ctx, image, card, layout.coverHeight)
    else avatar(ctx, image, width - 76, 25, 50, '#52897c')
  }, AbortSignal.timeout(12000))
  return toImage(canvas)
}
