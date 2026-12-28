import { Config } from '#components'
import palette from '../../resources/push/palette.cjs'
import { canvasPKG, createCanvas, drawImages, toImage } from './canvas.js'
import { avatar, box, icon, photo, steamMark, text } from './drawing.js'

const white = '#f4fbf9'
const dim = '#b3c9ca'
const fallback = { bg: '#203849', ink: white, muted: dim, accent: '#93efcf' }

function header (ctx, data, layout) {
  const bg = ctx.createLinearGradient(0, 0, layout.width, layout.height)
  bg.addColorStop(0, '#19383e')
  bg.addColorStop(0.35, '#14282e')
  bg.addColorStop(1, '#101c27')
  box(ctx, 0, 0, layout.width, layout.height, bg)
  steamMark(ctx, 34, 33, white, '#172f35', 48)
  text(ctx, '最近游玩', 98, 72, 40, white, 250, 'Bold')
  ctx.textAlign = 'right'
  text(ctx, data.username, 794, data.steamName ? 59 : 79, 28, white, 380, 'Bold')
  if (data.steamName) text(ctx, 'Steam · ' + data.steamName, 794, 91, 20, dim, 380)
  ctx.textAlign = 'left'
  if (layout.single) return
  text(ctx, '近两周', 34, 122, 23, dim)
  const x = 115 + text(ctx, layout.duration, 115, 122, 25, '#93efcf', 227, 'Bold')
  box(ctx, x + 18, 102, 1, 23, '#688083')
  text(ctx, layout.summary, x + 38, 122, 22, dim, 640 - x)
  for (const [i, part] of layout.parts.entries()) {
    box(ctx, part.left, 148, part.width, 15, part.color, Math.min(5, part.width / 2))
    const left = 34 + i * Math.min(173, 852 / layout.parts.length)
    box(ctx, left, 181, 12, 12, part.color, 4)
    const w = text(ctx, part.label, left + 20, 194, 18, dim)
    text(ctx, part.share, left + w + 28, 194, 18, part.color, 74, 'Bold')
  }
}

function hero (ctx, card, image, tone) {
  const { bg, accent, ink, muted, glow } = tone
  photo(ctx, image, { x: 356, y: 0, w: 496, h: 232 })
  const fade = ctx.createLinearGradient(354, 0, 540, 0)
  fade.addColorStop(0, bg)
  fade.addColorStop(1, bg + '00')
  box(ctx, 352, 0, 190, 232, fade)
  if (glow) {
    const light = ctx.createRadialGradient(15, 0, 10, 15, 0, 288)
    light.addColorStop(0, glow)
    light.addColorStop(1, glow.slice(0, 7) + '00')
    box(ctx, 0, 0, 320, 232, light)
  }
  box(ctx, 30, 24, 48, 32, card.color, 10)
  text(ctx, card.rank, 42, 48, 19, '#102630', 32, 'Bold')
  text(ctx, card.label, 92, 49, 21, accent, 245, 'Bold')
  text(ctx, card.name, 28, 108, 36, ink, 361, 'Bold')
  const x = 28 + text(ctx, card.recent, 28, 157, 29, ink, 235, 'Bold')
  if (card.share) {
    box(ctx, x + 14, 139, 1, 19, muted + '85')
    text(ctx, card.share, x + 30, 156, 21, muted, 112, 'Bold')
  }
  text(ctx, card.lifetime, 30, 201, 20, muted, 350)
}

// 四列起把累计时长移到第二行，缩小间距，保留足够的标题宽度。
const tileText = {
  2: { pad: 18, clock: 21, offset: 29, timeY: 70, timeSize: 22, lineGap: 0, totalSize: 19 },
  3: { pad: 18, clock: 21, offset: 29, timeY: 70, timeSize: 20, lineGap: 0, totalSize: 16 },
  4: { pad: 13, clock: 21, offset: 29, timeY: 62, timeSize: 20, lineGap: 29, totalSize: 16 },
  5: { pad: 10, clock: 18, offset: 24, timeY: 56, timeSize: 18, lineGap: 26, totalSize: 16 },
  6: { pad: 7, clock: 16, offset: 20, timeY: 51, timeSize: 16, lineGap: 24, totalSize: 14 }
}

function tile (ctx, card, image, tone, { columns, coverHeight: h }) {
  const { width } = card
  const { bg, ink, accent, muted } = tone
  const { pad, clock, offset, timeY, timeSize, lineGap, totalSize } = tileText[columns]
  const tight = columns >= 5
  const small = columns === 6
  photo(ctx, image, { x: 0, y: 0, w: width, h })
  const fadeHeight = small ? h * 0.4 : 34
  const fade = ctx.createLinearGradient(0, h - fadeHeight, 0, h)
  fade.addColorStop(0, bg + '00')
  fade.addColorStop(1, bg)
  box(ctx, 0, h - fadeHeight, width, fadeHeight + 1, fade)
  const badge = small ? 10 + card.rank.length * 9 : tight ? 14 + card.rank.length * 11 : Math.max(46, 16 + card.rank.length * 13)
  const inset = small ? 5 : tight ? 8 : 12
  box(ctx, inset, inset, badge, small ? 20 : tight ? 25 : 31, card.color, small ? 6 : tight ? 8 : 10)
  ctx.textAlign = 'center'
  text(ctx, card.rank, inset + badge / 2, small ? 20 : tight ? 27 : 35, small ? 13 : tight ? 16 : 19, '#102630', badge - 6, 'Bold')
  ctx.textAlign = 'left'
  text(ctx, card.name, pad, h + (small ? 25 : 29), card.titleSize, ink, width - pad * 2, 'Bold')
  const y = h + timeY
  const max = lineGap ? width - 2 * pad - offset : columns === 2 ? 211 : 94
  icon(ctx, 'clock', pad, y - clock + 2, clock, accent)
  text(ctx, card.recent, pad + offset, y, timeSize, accent, max, 'Bold')
  if (!lineGap) ctx.textAlign = 'right'
  text(ctx, card.lifetime, lineGap ? pad : width - pad, y + lineGap, totalSize, muted,
    lineGap ? width - 2 * pad : width - 2 * pad - 36 - max)
}

export async function render (data, layout, signal = AbortSignal.timeout(12000)) {
  if (!canvasPKG) return Config.tips.makeImageFailedTips
  const { width, height, scale, cards } = layout
  const { canvas, ctx } = createCanvas(Math.ceil(width * scale), Math.ceil(height * scale))
  ctx.scale(scale, scale)
  ctx.imageSmoothingQuality = 'high'
  header(ctx, data, layout)
  const slots = [{ source: data.avatar }, ...cards.map(card => ({ source: card.image, card }))]
  await drawImages(ctx, slots, (ctx, image, { card }) => {
    if (!card) return avatar(ctx, image, 815, 36, 68, '#ffffff75')
    const tone = palette(image, true, canvasPKG.createCanvas, !card.hero) || fallback
    ctx.save()
    ctx.translate(card.left, card.top)
    box(ctx, 0, 0, card.width, card.height, tone.bg, card.hero ? 23 : layout.columns === 6 ? 12 : 18)
    ctx.clip()
    if (card.hero) hero(ctx, card, image, tone)
    else tile(ctx, card, image, tone, layout)
    ctx.restore()
  }, signal)
  return toImage(canvas)
}
