import { Config, Version } from '#components'
import { gridRows } from '../gridColumns.js'
import { canvasPKG, createCanvas, drawImages, toImage } from './canvas.js'
import { icon, steamMark, text } from './drawing.js'

const cardWidth = 318
const coverHeight = 149
const gapX = 19
const gapY = 23
const margin = 40
const hours = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

function layout ({ games, hidePlaytime }, columns) {
  const cardHeight = hidePlaytime ? 230 : 260
  const compact = columns === 1
  const top = compact ? 218 : 152
  const width = margin * 2 + columns * (cardWidth + gapX) - gapX
  const height = top + Math.ceil(games.length / columns) * (cardHeight + gapY) + 64
  let rank = 0
  const slots = gridRows(games, columns).flatMap((items, row) => {
    const offset = Math.round((columns - items.length) * (cardWidth + gapX) / 2)
    return items.map((game, col) => ({
      game,
      cardHeight,
      hidePlaytime,
      source: game.image,
      rank: String(++rank).padStart(2, '0'),
      x: margin + offset + col * (cardWidth + gapX),
      y: top + row * (cardHeight + gapY)
    }))
  })
  return { width, height, slots, compact }
}

function drawPage (ctx, { width, height, compact }, { username, steamName, title, count, summary, order, playtimeForever, playtime2weeks }) {
  const background = ctx.createLinearGradient(0, 0, width, height)
  background.addColorStop(0, '#152f32')
  background.addColorStop(0.55, '#162325')
  background.addColorStop(1, '#242526')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, width, height)

  const right = width - margin
  const primary = '#fcf5e9'
  const secondary = '#bbceca'
  steamMark(ctx, margin, 34, primary, '#152f32', 43)
  text(ctx, 'STEAM', 94, 68, 31, primary, 126, 'Bold')
  ctx.textAlign = 'right'
  const countWidth = text(ctx, `${count} 款游戏`, right, 67, compact ? 19 : 23, '#ade6d2', null, 'Bold')
  const stats = summary || `累计 ${hours.format(playtimeForever / 60)} 小时    /    近两周 ${hours.format(playtime2weeks / 60)} 小时`
  if (!compact) {
    ctx.fillStyle = '#73918d'
    ctx.fillRect(229, 42, 1, 26)
  }
  ctx.textAlign = 'left'
  const x = compact ? margin : 251
  const y = compact ? 117 : 66
  const room = right - x - (compact ? 0 : countWidth + 18)
  const nameWidth = text(ctx, username, x, y, 26, primary, (room - 11 - title.length * 26) * (steamName ? 0.46 : 1), 'Bold')
  const titleWidth = nameWidth + text(ctx, ' ' + title, x + nameWidth, y, 26, primary, null, 'Bold')
  if (steamName) text(ctx, 'Steam · ' + steamName, x + titleWidth + 15, y, compact ? 16 : 19, secondary, room - titleWidth - 15)

  ctx.textAlign = compact ? 'left' : 'right'
  const orderWidth = text(ctx, order, compact ? margin : right, compact ? 186 : 119, compact ? 16 : 19, secondary)
  // 窄版按剩余宽度收紧统计行，保留两组完整的时长和单位。
  ctx.textAlign = 'left'
  ctx.font = compact ? '16px MiSans' : '21px MiSans'
  ctx.fillText(stats, margin, compact ? 155 : 119, compact ? cardWidth : width - 2 * margin - orderWidth - 16)

  ctx.fillStyle = '#ffffff26'
  ctx.fillRect(margin, height - 58, width - 2 * margin, 1)
  const size = compact ? 14 : 16
  text(ctx, `${Version.pluginName}   /   v${Version.pluginVersion}`, margin, height - 22, size, '#94a8a6')
  ctx.textAlign = 'right'
  text(ctx, `${Version.BotName}   v${Version.BotVersion}`, right, height - 22, size, '#94a8a6')
}

// 同一张库存图复用一块小画布取色，避免逐张读取原尺寸封面的像素。
function coverColor (sample, image) {
  if (!image) return '#2e4448'
  sample.clearRect(0, 0, 8, 6)
  sample.drawImage(image, 0, 0, 8, 6)
  const { data } = sample.getImageData(0, 0, 8, 6)
  const rgb = [0, 0, 0]
  for (let i = 0; i < data.length; i += 4) {
    for (let c = 0; c < 3; c++) rgb[c] += data[i + c]
  }
  // 压低亮度，给白色标题留出对比度。
  return `rgb(${rgb.map(sum => Math.round(29 + 0.28 * sum / 48))})`
}

function drawCard (ctx, image, { x, y, game, rank, cardHeight, hidePlaytime }, sample) {
  ctx.save()
  ctx.translate(x, y)
  ctx.beginPath()
  ctx.roundRect(0, 0, cardWidth, cardHeight, 15)
  ctx.clip()
  ctx.fillStyle = coverColor(sample, image)
  ctx.fillRect(0, 0, cardWidth, cardHeight)
  if (image) {
    const scale = Math.max(cardWidth / image.width, coverHeight / image.height)
    const w = cardWidth / scale
    const h = coverHeight / scale
    ctx.drawImage(image, (image.width - w) / 2, (image.height - h) / 2, w, h, 0, 0, cardWidth, coverHeight)
  } else {
    steamMark(ctx, 129, 45, '#8aa8a7', '#2e4448', 60)
  }
  const shade = ctx.createLinearGradient(0, coverHeight, 0, cardHeight)
  shade.addColorStop(0, '#00000000')
  shade.addColorStop(1, '#00000040')
  ctx.fillStyle = shade
  ctx.fillRect(0, coverHeight, cardWidth, cardHeight - coverHeight)

  ctx.textAlign = 'right'
  const rankWidth = text(ctx, rank, 300, 184, 18, '#ffffff99', null, 'Bold')
  ctx.textAlign = 'left'
  text(ctx, game.name || `App ${game.appid}`, 16, 186, 23, '#fffefa', 268 - rankWidth, 'Bold')
  text(ctx, `AppID  ${game.appid}`, 17, 211, 15, '#ffffffbc')
  if (!hidePlaytime) {
    icon(ctx, 'clock', 16, 224, 19, '#ffffffe0')
    text(ctx, `${hours.format((game.playtime_forever || 0) / 60)} h`, 43, 241, 18, '#ffffffe6', null, 'Bold')
    if (game.playtime_2weeks) {
      ctx.textAlign = 'right'
      text(ctx, `近两周  ${hours.format(game.playtime_2weeks / 60)} h`, 299, 241, 16, '#b2f5db')
    }
  }
  ctx.restore()
}

export async function render (data, columns, signal = AbortSignal.timeout(12000)) {
  if (!canvasPKG) return Config.tips.makeImageFailedTips
  const page = layout(data, columns)
  // 过大的库存等比缩放，限制画布内存和 JPEG 边长，保留全部待展示的卡片。
  const scale = Math.min(1, 65000 / Math.max(page.width, page.height), Math.sqrt(24000000 / (page.width * page.height)))
  const { ctx, canvas } = createCanvas(Math.ceil(page.width * scale), Math.ceil(page.height * scale))
  ctx.scale(scale, scale)
  drawPage(ctx, page, data)
  const sample = canvasPKG.createCanvas(8, 6).getContext('2d')
  await drawImages(ctx, page.slots, (ctx, image, slot) => drawCard(ctx, image, slot, sample), signal)
  return toImage(canvas)
}
