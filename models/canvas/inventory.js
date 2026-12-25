import _ from 'lodash'
import { utils } from '#models'
import { Config, Version } from '#components'
import { canvasPKG, drawImages, createCanvas, toImage } from './canvas.js'
import { steamMark, text } from './drawing.js'

function box (ctx, x, y, w, h, color, radius = 0) {
  ctx.fillStyle = color
  if (!radius) return ctx.fillRect(x, y, w, h)
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, radius)
  ctx.fill()
}

function strokeBox (ctx, x, y, w, h, color, radius = 0) {
  ctx.strokeStyle = color
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, radius)
  ctx.stroke()
}

function drawSlotImage (ctx, image, { x, y, width, height, radius, isAvatar }) {
  if (isAvatar) {
    box(ctx, x - 2, y - 2, width + 4, height + 4, 'rgba(255, 255, 255, 0.35)', radius + 2)
  }
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, radius)
  ctx.clip()
  if (image) {
    const scale = Math.max(width / image.width, height / image.height)
    const sw = width / scale
    const sh = height / scale
    ctx.drawImage(image, (image.width - sw) / 2, (image.height - sh) / 2, sw, sh, x, y, width, height)
  } else {
    box(ctx, x, y, width, height, '#1d393d')
    const size = Math.min(width, height) * 0.54
    steamMark(ctx, x + (width - size) / 2, y + (height - size) / 2, '#8aa8a7', '#1d393d', size)
  }
  ctx.restore()
}

export async function render (data, lineItemCount) {
  if (!canvasPKG) return Config.tips.makeImageFailedTips
  const cols = Math.max(1, lineItemCount || 1)
  const margin = 36
  const gameWidth = 440
  const gameHeight = 104
  const gap = 14
  const canvasWidth = margin * 2 + cols * gameWidth + (cols - 1) * gap
  const contentWidth = canvasWidth - margin * 2
  const totalCount = _.sumBy(data, s => s.games?.length || 0)

  // 预计算各分区与卡片位置
  let y = 94
  const sections = []
  const images = []
  for (const [sIdx, section] of data.entries()) {
    const sec = { section, sIdx, y, descLines: section.desc || [], cards: [] }
    if (sIdx > 0) y += 44
    if (sec.descLines.length) y += sec.descLines.length * 26 + 8
    const games = section.games || []
    let index = 1
    for (const rowItems of _.chunk(games, cols)) {
      rowItems.forEach((item, colIdx) => {
        const x = margin + colIdx * (gameWidth + gap)
        sec.cards.push({ item, index, x, y })
        if (!item.noImg) {
          const source = item.image || (item.appid ? utils.steam.getHeaderImgUrlByAppid(item.appid) : '')
          const w = item.isAvatar ? 62 : 132
          const h = 62
          images.push({
            source,
            x: x + 14,
            y: y + 28,
            width: w,
            height: h,
            radius: item.isAvatar ? 31 : 10,
            isAvatar: Boolean(item.isAvatar)
          })
        }
        index++
      })
      y += gameHeight + gap
    }
    sections.push(sec)
    y += 14
  }
  const canvasHeight = y + 62

  const scale = Math.min(1, 65000 / Math.max(canvasWidth, canvasHeight), Math.sqrt(24000000 / (canvasWidth * canvasHeight)))
  const { ctx, canvas } = createCanvas(Math.ceil(canvasWidth * scale), Math.ceil(canvasHeight * scale))
  ctx.scale(scale, scale)
  ctx.imageSmoothingQuality = 'high'

  // 统一深青灰渐变背景
  const background = ctx.createLinearGradient(0, 0, canvasWidth, canvasHeight)
  background.addColorStop(0, '#152f32')
  background.addColorStop(0.55, '#162325')
  background.addColorStop(1, '#242526')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, canvasWidth, canvasHeight)

  // 顶部 STEAM 品牌栏
  const right = canvasWidth - margin
  steamMark(ctx, margin, 26, '#fcf5e9', '#152f32', 40)
  text(ctx, 'STEAM', margin + 50, 58, 28, '#fcf5e9', 118, 'Bold')
  ctx.textAlign = 'right'
  const countW = text(ctx, `共 ${totalCount} 项`, right, 57, 20, '#ade6d2', 180, 'Bold')
  ctx.textAlign = 'left'
  box(ctx, margin + 174, 34, 1, 24, '#73918d')
  text(ctx, data[0]?.title || 'Steam 列表', margin + 194, 57, 24, '#fcf5e9', right - (margin + 194) - countW - 20, 'Bold')
  box(ctx, margin, 78, contentWidth, 1, 'rgba(255, 255, 255, 0.12)')

  for (const sec of sections) {
    let cursorY = sec.y
    if (sec.sIdx > 0) {
      text(ctx, sec.section.title || '', margin, cursorY + 22, 22, '#fcf5e9', contentWidth, 'Bold')
      box(ctx, margin, cursorY + 34, contentWidth, 1, 'rgba(255, 255, 255, 0.1)')
      cursorY += 44
    }
    for (const line of sec.descLines) {
      text(ctx, line, margin, cursorY + 18, 17, '#bbceca', contentWidth)
      cursorY += 26
    }

    for (const { item, index, x, y: cardY } of sec.cards) {
      box(ctx, x, cardY, gameWidth, gameHeight, 'rgba(255, 255, 255, 0.055)', 14)
      strokeBox(ctx, x, cardY, gameWidth, gameHeight, 'rgba(173, 230, 210, 0.13)', 14)

      // 顶部序号与 AppID
      text(ctx, String(index).padStart(2, '0'), x + 14, cardY + 20, 13, '#ade6d2', 40, 'Bold')
      if (item.appid) {
        ctx.textAlign = 'right'
        text(ctx, `AppID ${item.appid}`, x + gameWidth - 14, cardY + 20, 13, '#9bb5b0', 160)
        ctx.textAlign = 'left'
      }

      let leftX = x + 14
      if (!item.noImg) leftX += (item.isAvatar ? 62 : 132) + 12

      let rightReserve = 14
      if (item.price) {
        rightReserve = 96
        const px = x + gameWidth - 14
        ctx.textAlign = 'right'
        if (item.price.discount) {
          const badge = `-${item.price.discount}%`
          ctx.font = '13px Bold'
          const bw = ctx.measureText(badge).width + 12
          box(ctx, px - bw, cardY + 30, bw, 20, '#a4d007', 5)
          text(ctx, badge, px - 6, cardY + 45, 13, '#132208', bw, 'Bold')
          text(ctx, item.price.current || '', px, cardY + 70, 17, '#fcf5e9', 88, 'Bold')
          const origW = text(ctx, item.price.original || '', px, cardY + 90, 13, '#9bb5b0', 88)
          box(ctx, px - origW, cardY + 85, origW, 1, '#9bb5b0')
        } else {
          text(ctx, item.price.original || '', px, cardY + 64, 17, '#fcf5e9', 88, 'Bold')
        }
        ctx.textAlign = 'left'
      }

      const maxTextW = Math.max(60, x + gameWidth - rightReserve - leftX)
      text(ctx, item.name || '', leftX, cardY + 46, 18, '#fffefa', maxTextW, 'Bold')

      if (item.detailPercent) {
        const pct = Math.max(0, Math.min(100, Number(item.detailPercent) || 0))
        const pctLabel = item.detail ? String(item.detail) : `${pct}%`
        const barW = Math.max(40, maxTextW - 56)
        box(ctx, leftX, cardY + 60, barW, 7, 'rgba(255, 255, 255, 0.12)', 4)
        if (pct > 0) box(ctx, leftX, cardY + 60, Math.max(8, barW * pct / 100), 7, '#7fd9bb', 4)
        text(ctx, pctLabel, leftX + barW + 8, cardY + 68, 14, '#ade6d2', 48, 'Bold')
      } else if (item.detail) {
        text(ctx, String(item.detail), leftX, cardY + 69, 15, '#c2d6d2', maxTextW)
      }

      if (item.desc) {
        const descText = String(item.desc)
        if (item.descBgColor) {
          ctx.font = '13px Bold'
          const chipW = Math.min(maxTextW, ctx.measureText(descText).width + 18)
          box(ctx, leftX, cardY + 76, chipW, 20, item.descBgColor, 10)
          text(ctx, descText, leftX + 9, cardY + 91, 13, '#10221c', chipW - 14, 'Bold')
        } else {
          text(ctx, descText, leftX, cardY + 91, 14, '#9bb5b0', maxTextW)
        }
      }
    }
  }

  // 底部统一版权栏
  box(ctx, margin, canvasHeight - 52, contentWidth, 1, '#ffffff26')
  text(ctx, `${Version.pluginName}   /   v${Version.pluginVersion}`, margin, canvasHeight - 18, 15, '#94a8a6')
  ctx.textAlign = 'right'
  text(ctx, `${Version.BotName}   v${Version.BotVersion}`, right, canvasHeight - 18, 15, '#94a8a6')

  await drawImages(ctx, images, drawSlotImage, AbortSignal.timeout(15000))
  return toImage(canvas)
}
