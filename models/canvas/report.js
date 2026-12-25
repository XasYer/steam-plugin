import { Config, Version } from '#components'
import { canvasPKG, createCanvas, drawImages, toImage } from './canvas.js'
import { steamMark, text } from './drawing.js'

const cardWidth = 318
const cardHeight = 260
const coverHeight = 149
const gapX = 19
const gapY = 20
const margin = 40
const rowHeight = 82
const rowGap = 13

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

function coverColor (sample, image) {
  if (!image) return '#2e4448'
  sample.clearRect(0, 0, 8, 6)
  sample.drawImage(image, 0, 0, 8, 6)
  const { data } = sample.getImageData(0, 0, 8, 6)
  const rgb = [0, 0, 0]
  for (let i = 0; i < data.length; i += 4) {
    for (let c = 0; c < 3; c++) rgb[c] += data[i + c]
  }
  return `rgb(${rgb.map(sum => Math.round(29 + 0.28 * sum / 48))})`
}

function measureLayout (data, columns) {
  const compact = columns === 1
  const width = margin * 2 + columns * (cardWidth + gapX) - gapX
  const contentWidth = width - margin * 2
  const metricsCols = columns === 1 ? 1 : columns === 2 ? 2 : 3
  const metrics = data.metrics || []
  const notes = data.notes || []
  const sections = data.sections || []
  let y = compact ? 156 : 104
  if (data.summary || data.note) y += compact ? 58 : 38

  const metricBoxes = []
  if (metrics.length) {
    const colWidth = (contentWidth - (metricsCols - 1) * 16) / metricsCols
    const boxHeight = 96
    metrics.forEach((item, index) => {
      const col = index % metricsCols
      const row = Math.floor(index / metricsCols)
      metricBoxes.push({
        item,
        x: margin + col * (colWidth + 16),
        y: y + row * (boxHeight + 16),
        w: colWidth,
        h: boxHeight
      })
    })
    y += Math.ceil(metrics.length / metricsCols) * (boxHeight + 16) + 8
  }

  let notesBox = null
  if (notes.length) {
    const height = 28 + notes.length * 28
    notesBox = { x: margin, y, w: contentWidth, h: height, lines: notes }
    y += height + 24
  }

  const sectionLayouts = []
  const slots = []
  for (const section of sections) {
    const sec = { section, y, items: [] }
    if (section.title) y += 46
    const items = section.items || []
    if (!items.length) {
      sec.emptyY = y
      y += 66
    } else if (section.layout === 'rows') {
      for (const item of items) {
        const entry = { kind: 'row', item, x: margin, y, w: contentWidth, h: rowHeight }
        sec.items.push(entry)
        if (!item.noImg) {
          slots.push({
            kind: item.isAvatar ? 'avatar' : 'mini',
            source: item.image,
            x: margin + (item.rank ? 56 : 18),
            y: y + (item.isAvatar ? 14 : 16),
            w: item.isAvatar ? 54 : 104,
            h: item.isAvatar ? 54 : 50
          })
        }
        y += rowHeight + rowGap
      }
    } else {
      items.forEach((item, index) => {
        const row = Math.floor(index / columns)
        const col = index % columns
        const slot = {
          kind: 'card',
          item,
          source: item.image,
          x: margin + col * (cardWidth + gapX),
          y: y + row * (cardHeight + gapY)
        }
        slots.push(slot)
      })
      y += Math.ceil(items.length / columns) * (cardHeight + gapY)
    }
    sectionLayouts.push(sec)
    y += 18
  }

  const height = y + 66
  return { width, height, contentWidth, compact, metricBoxes, notesBox, sectionLayouts, slots }
}

function drawHeader (ctx, layout, data) {
  const { width, compact } = layout
  const right = width - margin
  const background = ctx.createLinearGradient(0, 0, width, layout.height)
  background.addColorStop(0, '#152f32')
  background.addColorStop(0.55, '#162325')
  background.addColorStop(1, '#242526')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, width, layout.height)

  steamMark(ctx, margin, 34, '#fcf5e9', '#152f32', 43)
  text(ctx, 'STEAM', 94, 68, 31, '#fcf5e9', 126, 'Bold')
  let badgeWidth = 0
  if (data.badge) {
    ctx.textAlign = 'right'
    badgeWidth = text(ctx, data.badge, right, 67, compact ? 19 : 22, '#ade6d2', 220, 'Bold')
  }
  if (!compact) {
    ctx.fillStyle = '#73918d'
    ctx.fillRect(229, 42, 1, 26)
  }
  ctx.textAlign = 'left'
  const titleX = compact ? margin : 251
  const titleY = compact ? 117 : 66
  const maxTitleWidth = right - titleX - (compact ? 0 : badgeWidth + 20)
  text(ctx, data.title || 'Steam 报告', titleX, titleY, 26, '#fcf5e9', maxTitleWidth, 'Bold')

  if (data.summary || data.note) {
    const sy = compact ? 156 : 114
    let noteWidth = 0
    if (data.note) {
      ctx.textAlign = compact ? 'left' : 'right'
      noteWidth = text(ctx, data.note, compact ? margin : right, compact ? sy + 28 : sy, compact ? 16 : 17, '#9bb5b0', layout.contentWidth)
    }
    ctx.textAlign = 'left'
    if (data.summary) {
      text(ctx, data.summary, margin, sy, compact ? 17 : 19, '#bbceca', compact ? layout.contentWidth : layout.contentWidth - noteWidth - 18)
    }
  }
}

function drawStatic (ctx, layout, data) {
  drawHeader(ctx, layout, data)

  for (const { item, x, y, w, h } of layout.metricBoxes) {
    box(ctx, x, y, w, h, 'rgba(255, 255, 255, 0.05)', 14)
    strokeBox(ctx, x, y, w, h, 'rgba(173, 230, 210, 0.16)', 14)
    text(ctx, item.label || '', x + 16, y + 28, 15, '#9bb5b0', w - 32)
    text(ctx, item.value || '', x + 16, y + 60, 25, '#fcf5e9', w - 32, 'Bold')
    if (item.sub) text(ctx, item.sub, x + 16, y + 83, 14, '#ade6d2', w - 32)
  }

  if (layout.notesBox) {
    const { x, y, w, h, lines } = layout.notesBox
    box(ctx, x, y, w, h, 'rgba(0, 0, 0, 0.24)', 12)
    box(ctx, x, y, 4, h, '#ade6d2', 2)
    lines.forEach((line, index) => {
      text(ctx, line, x + 18, y + 32 + index * 28, 16, '#d6e4e1', w - 34)
    })
  }

  for (const sec of layout.sectionLayouts) {
    const { section } = sec
    if (section.title) {
      text(ctx, section.title, margin, sec.y + 24, 22, '#fcf5e9', layout.contentWidth - 200, 'Bold')
      if (section.desc) {
        ctx.textAlign = 'right'
        text(ctx, section.desc, layout.width - margin, sec.y + 23, 16, '#9bb5b0', 360)
        ctx.textAlign = 'left'
      }
      box(ctx, margin, sec.y + 36, layout.contentWidth, 1, 'rgba(255, 255, 255, 0.1)')
    }
    if (sec.emptyY != null) {
      box(ctx, margin, sec.emptyY, layout.contentWidth, 56, 'rgba(255, 255, 255, 0.04)', 12)
      ctx.textAlign = 'center'
      text(ctx, section.empty || '暂无数据', layout.width / 2, sec.emptyY + 35, 17, '#94a8a6')
      ctx.textAlign = 'left'
    }
    for (const entry of sec.items) {
      drawRowFrame(ctx, entry)
    }
  }

  box(ctx, margin, layout.height - 56, layout.contentWidth, 1, '#ffffff26')
  const size = layout.compact ? 14 : 16
  text(ctx, `${Version.pluginName}   /   v${Version.pluginVersion}`, margin, layout.height - 20, size, '#94a8a6')
  ctx.textAlign = 'right'
  text(ctx, `${Version.BotName}   v${Version.BotVersion}`, layout.width - margin, layout.height - 20, size, '#94a8a6')
  ctx.textAlign = 'left'
}

function drawRowFrame (ctx, { item, x, y, w, h }) {
  box(ctx, x, y, w, h, 'rgba(255, 255, 255, 0.05)', 14)
  strokeBox(ctx, x, y, w, h, 'rgba(255, 255, 255, 0.08)', 14)
  let left = x + 18
  if (item.rank) {
    ctx.textAlign = 'center'
    text(ctx, item.rank, x + 32, y + 48, 19, '#ade6d2', 36, 'Bold')
    ctx.textAlign = 'left'
    left = x + 56
  }
  if (!item.noImg) left += item.isAvatar ? 70 : 120
  let sideWidth = 0
  if (item.value || item.sub) {
    ctx.textAlign = 'right'
    const rightX = x + w - 18
    const vWidth = item.value ? text(ctx, item.value, rightX, y + (item.sub ? 38 : 48), 20, '#b2f5db', 220, 'Bold') : 0
    const sWidth = item.sub ? text(ctx, item.sub, rightX, y + 63, 15, '#9bb5b0', 220) : 0
    ctx.textAlign = 'left'
    sideWidth = Math.max(vWidth, sWidth) + 20
  }
  const mainWidth = Math.max(80, x + w - 18 - sideWidth - left)
  const titleY = item.detail || item.percent != null ? y + 34 : y + 48
  text(ctx, item.name || '', left, titleY, 20, '#fffefa', mainWidth, 'Bold')
  if (item.detail) text(ctx, item.detail, left, y + 58, 15, '#b7cbc7', mainWidth)
  if (item.percent != null) {
    const pct = Math.max(0, Math.min(100, Number(item.percent) || 0))
    const barY = item.detail ? y + 66 : y + 52
    box(ctx, left, barY, mainWidth, 7, 'rgba(255, 255, 255, 0.12)', 4)
    if (pct > 0) box(ctx, left, barY, Math.max(8, mainWidth * pct / 100), 7, '#7fd9bb', 4)
  }
}

function drawPhoto (ctx, image, { x, y, w, h, radius }) {
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, radius)
  ctx.clip()
  if (image) {
    const scale = Math.max(w / image.width, h / image.height)
    const sw = w / scale
    const sh = h / scale
    ctx.drawImage(image, (image.width - sw) / 2, (image.height - sh) / 2, sw, sh, x, y, w, h)
  } else {
    box(ctx, x, y, w, h, '#1d393d')
    const size = Math.min(w, h) * 0.52
    steamMark(ctx, x + (w - size) / 2, y + (h - size) / 2, '#8aa8a7', '#1d393d', size)
  }
  ctx.restore()
}

function drawCard (ctx, image, { x, y, item }, sample) {
  ctx.save()
  ctx.translate(x, y)
  ctx.beginPath()
  ctx.roundRect(0, 0, cardWidth, cardHeight, 15)
  ctx.clip()
  ctx.fillStyle = coverColor(sample, image)
  ctx.fillRect(0, 0, cardWidth, cardHeight)
  drawPhoto(ctx, image, { x: 0, y: 0, w: cardWidth, h: coverHeight, radius: 0 })

  const shade = ctx.createLinearGradient(0, coverHeight, 0, cardHeight)
  shade.addColorStop(0, '#00000000')
  shade.addColorStop(1, '#00000040')
  ctx.fillStyle = shade
  ctx.fillRect(0, coverHeight, cardWidth, cardHeight - coverHeight)

  let rankWidth = 0
  if (item.rank) {
    ctx.textAlign = 'right'
    rankWidth = text(ctx, item.rank, 302, 184, 17, '#ffffff99', null, 'Bold')
    ctx.textAlign = 'left'
  }
  text(ctx, item.name || `App ${item.appid}`, 16, 186, 22, '#fffefa', 280 - rankWidth, 'Bold')

  if (item.price?.discount) {
    const badgeText = `-${item.price.discount}%`
    ctx.font = '15px Bold'
    const bw = ctx.measureText(badgeText).width + 14
    box(ctx, 16, 197, bw, 22, '#a4d007', 6)
    text(ctx, badgeText, 23, 213, 15, '#132208', bw, 'Bold')
    const curW = text(ctx, item.price.current || '', 16 + bw + 8, 213, 17, '#fcf5e9', 120, 'Bold')
    if (item.price.original) {
      const ox = 16 + bw + 8 + curW + 8
      const ow = text(ctx, item.price.original, ox, 213, 15, '#ffffff80', 100)
      box(ctx, ox, 207, ow, 1, '#ffffff80')
    }
  } else {
    const detail = item.detail || (item.appid ? `AppID  ${item.appid}` : '')
    if (detail) text(ctx, detail, 16, 213, 16, '#ffffffbc', 286)
  }

  let accentWidth = 0
  if (item.accent) {
    ctx.textAlign = 'right'
    accentWidth = text(ctx, item.accent, 302, 241, 16, '#b2f5db', 140, 'Bold')
    ctx.textAlign = 'left'
  }
  if (item.desc) text(ctx, item.desc, 16, 241, 17, '#ffffffe6', 280 - accentWidth)
  ctx.restore()
}

export async function render (data, columns) {
  if (!canvasPKG) return Config.tips.makeImageFailedTips
  const layout = measureLayout(data, columns)
  const scale = Math.min(1, 65000 / Math.max(layout.width, layout.height), Math.sqrt(24000000 / (layout.width * layout.height)))
  const { ctx, canvas } = createCanvas(Math.ceil(layout.width * scale), Math.ceil(layout.height * scale))
  const signal = AbortSignal.timeout(15000)
  ctx.scale(scale, scale)
  ctx.imageSmoothingQuality = 'high'
  drawStatic(ctx, layout, data)
  const sample = canvasPKG.createCanvas(8, 6).getContext('2d')
  await drawImages(ctx, layout.slots, (ctx, image, slot) => {
    if (slot.kind === 'card') {
      drawCard(ctx, image, slot, sample)
    } else if (slot.kind === 'avatar') {
      box(ctx, slot.x - 2, slot.y - 2, slot.w + 4, slot.h + 4, 'rgba(255, 255, 255, 0.35)', (slot.w + 4) / 2)
      drawPhoto(ctx, image, { x: slot.x, y: slot.y, w: slot.w, h: slot.h, radius: slot.w / 2 })
    } else {
      drawPhoto(ctx, image, { x: slot.x, y: slot.y, w: slot.w, h: slot.h, radius: 8 })
    }
  }, signal)
  return toImage(canvas)
}
