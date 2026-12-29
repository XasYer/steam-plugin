import { pushSheet } from '../pictures/push.js'
import { renderManual } from './sheet.js'
import { Config } from '#components'
import { canvasPKG, createCanvas, drawImages, toImage } from './canvas.js'
import { box, icon, photo, text } from './drawing.js'

function gradient (ctx, width, ...stops) {
  const fill = ctx.createLinearGradient(0, 0, width, 0)
  for (const [position, color] of stops) fill.addColorStop(position, color)
  return fill
}

function drawSale (ctx, image, { game, y }) {
  const base = '#0a201e'
  const green = '#c0fa74'
  const fade = gradient(ctx, 460, [0, '#0a201e00'], [0.56, '#0a201e00'], [0.98, base])
  box(ctx, 0, y, 830, 214, gradient(ctx, 830, [0, base], [0.56, base], [1, '#213e2f']))
  photo(ctx, image, { x: 0, y, w: 460, h: 214 })
  box(ctx, 0, y, 460, 214, fade)
  text(ctx, game.name || 'AppID ' + game.appid, 415, y + 66, 34, '#f1ffd0', 292, 'Bold')
  text(ctx, '降价了', 720, y + 63, 23, green, 85, 'Bold')
  box(ctx, 416, y + 94, 106, 52, green, 10)
  ctx.textAlign = 'center'
  text(ctx, '−' + game.price.discount + '%', 469, y + 130, 27, '#102a20', 103, 'Bold')
  ctx.textAlign = 'right'
  const original = game.price.original || ''
  ctx.font = '22px MiSans'
  ctx.fillStyle = '#adc4ba'
  const width = Math.min(105, ctx.measureText(original).width)
  ctx.fillText(original, 795, y + 134, 105)
  if (width) box(ctx, 795 - width, y + 125, width, 2, '#adc4ba')
  ctx.textAlign = 'left'
  const price = game.price.current || ''
  ctx.font = '37px Bold'
  ctx.fillStyle = '#fff'
  ctx.fillText(price, 537, y + 136, 246 - width)
  if (game.desc) {
    icon(ctx, 'clock', 416, y + 168, 23, '#b0cdbf')
    text(ctx, game.desc, 450, y + 188, 21, '#b0cdbf', 345)
  }
  if (y) box(ctx, 460, y, 370, 1, '#ffffff22')
}

export async function render (card, layout, signal = AbortSignal.timeout(12000)) {
  if (!canvasPKG) return Config.tips.makeImageFailedTips
  const sheet = pushSheet({ card, layout })
  if (sheet) return renderManual(sheet, layout.scale, signal)
  const { width, height, scale } = layout
  const { canvas, ctx } = createCanvas(Math.ceil(width * scale), Math.ceil(height * scale))
  ctx.scale(scale, scale)
  ctx.imageSmoothingQuality = 'high'
  const offers = card.games.map((game, index) => ({ source: game.image, game, y: index * 214 }))
  await drawImages(ctx, offers, drawSale, signal)
  return toImage(canvas)
}
