import pushPalette from '../../resources/push/palette.cjs'
import { Config } from '#components'
import { canvasPKG, createCanvas, drawImages, toImage } from './canvas.js'
import { icon, steamMark, text } from './drawing.js'

function gradient (ctx, width, ...stops) {
  const fill = ctx.createLinearGradient(0, 0, width, 0)
  for (const [position, color] of stops) fill.addColorStop(position, color)
  return fill
}

function box (ctx, x, y, w, h, color, radius = 0) {
  ctx.fillStyle = color
  if (!radius) return ctx.fillRect(x, y, w, h)
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, radius)
  ctx.fill()
}

function photo (ctx, image, { x, y, w, h, r = 0 }) {
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.clip()
  if (image) {
    const k = Math.max(w / image.width, h / image.height)
    const sw = w / k
    const sh = h / k
    ctx.drawImage(image, (image.width - sw) / 2, (image.height - sh) / 2, sw, sh, x, y, w, h)
  } else {
    box(ctx, x, y, w, h, '#254159')
    const size = Math.min(w, h) * 0.56
    steamMark(ctx, x + (w - size) / 2, y + (h - size) / 2, '#89abc5', '#254159', size)
  }
  ctx.restore()
}

function avatar (ctx, image, x, y, size, border, radius = size / 2) {
  box(ctx, x - 2, y - 2, size + 4, size + 4, border, radius + 2)
  photo(ctx, image, { x, y, w: size, h: size, r: radius })
}

function bars (ctx, x, y, color) {
  const heights = [9, 19, 14, 23, 11]
  heights.forEach((h, i) => box(ctx, x + i * 5.5, y - h / 2, 3.2, h, color, 2))
}

function drawHero (ctx, row, cover, face) {
  const { bg, ink, muted, accent, glow: highlight } = pushPalette(cover, true, canvasPKG.createCanvas) || {
    bg: '#19374e', ink: '#ffffff', muted: '#d3e4ee', accent: '#aef8c4', glow: '#5ed3ff41'
  }
  box(ctx, 0, 0, 830, 226, bg)
  if (cover) photo(ctx, cover, { x: 345, y: 0, w: 485, h: 226 })
  else steamMark(ctx, 579, 20, '#ffffff38', bg, 186)
  box(ctx, 0, 0, 560, 226, gradient(ctx, 560, [0, bg], [0.65, bg], [1, bg + '00']))
  const glow = ctx.createRadialGradient(66, -36, 0, 66, -36, 360)
  glow.addColorStop(0, highlight)
  glow.addColorStop(1, highlight.slice(0, 7) + '00')
  box(ctx, 0, 0, 450, 226, glow)
  for (let x = 246; x < 414; x += 11) {
    for (let y = 6; y < 96; y += 11) box(ctx, x, y, 2, 2, ink + '19', 1)
  }
  avatar(ctx, face, 33, 26, 54, ink + '55')
  const x = 104 + text(ctx, row.names, 104, 63, 28, ink, 170, 'Bold')
  if (row.type === 'start') bars(ctx, x + 19, 53, accent)
  else box(ctx, x + 22, 46, 14, 14, accent, 3)
  text(ctx, row.action, x + 54, 61, 23, accent, 90, 'Bold')
  ctx.font = '44px Bold'
  const size = Math.max(29, Math.min(44, 44 * 367 / ctx.measureText(row.title).width))
  text(ctx, row.title, 31, 141, size, ink, 368, 'Bold')
  steamMark(ctx, 33, 171, muted, bg, 26)
  text(ctx, row.detail, 71, 192, 21, muted, 339)
}

function changeTitle (ctx, row, x, y, width, ink, muted) {
  const prev = text(ctx, row.previous, x, y, 27, muted, (width - 48) / 2, 'Bold')
  text(ctx, '→', x + prev + 10, y, 27, muted, 32, 'Bold')
  text(ctx, row.title, x + prev + 48, y, 29, ink, width - prev - 48, 'Bold')
}

function drawCompact (ctx, row, cover, face) {
  const { bg, edge, ink, muted } = pushPalette(face, false, canvasPKG.createCanvas) || {
    bg: '#eef2f6', edge: '#dbe4ed', ink: '#232b43', muted: '#535f78'
  }
  box(ctx, 0, 0, 830, 152, gradient(ctx, 830, [0, bg], [1, edge]))
  avatar(ctx, face, 25, 24, 103, '#ffffffaa', 23)
  box(ctx, 107, 106, 28, 28, bg, 14)
  box(ctx, 111, 110, 20, 20, row.online || row.type === 'switch' ? '#159f70' : '#8995a3', 10)
  const x = 153 + text(ctx, row.names, 153, 57, 29, ink, 243, 'Bold')
  text(ctx, row.action, x + 16, 55, 23, muted)
  if (row.type === 'switch') {
    changeTitle(ctx, row, 153, 110, 390, ink, muted)
    photo(ctx, cover, { x: 567, y: 19, w: 241, h: 113, r: 14 })
  } else {
    text(ctx, row.detail, 153, 106, 25, muted, 464)
    steamMark(ctx, 677, -15, ink + '16', edge, 200)
    text(ctx, row.time, 713, 86, 26, ink, 104, 'Bold')
  }
}

function drawGroup (ctx, card, layout, slots) {
  const white = '#f3f7ff'
  const green = '#98f3c1'
  const dim = '#b6c9dd'
  const line = '#ffffff20'
  box(ctx, 0, 0, 830, layout.height, gradient(ctx, 830, [0, '#14263a'], [0.55, '#101d30'], [1, '#1c243b']))
  const glow = ctx.createLinearGradient(0, 0, 0, 252)
  glow.addColorStop(0, '#2483b344')
  glow.addColorStop(1, '#2483b300')
  box(ctx, 0, 0, 830, 252, glow)
  steamMark(ctx, 34, 26, '#daecff', '#184467', 43)
  text(ctx, '群友动态', 93, 62, 32, white, 144, 'Bold')
  text(ctx, card.count, 249, 60, 22, dim)
  icon(ctx, 'clock', 704, 35, 24, dim)
  text(ctx, card.time, 732, 56, 23, dim, 78, 'Bold')
  let y = 96
  for (const row of card.rows) {
    box(ctx, 34, y - 1, 762, 1, line)
    slots.push({ source: row.image, x: 558, y: y + 18, w: 238, h: 111, r: 13 })
    row.users.forEach((user, i) => slots.push({ source: user.avatar, x: 38 + 44 * i, y: y + 39, user, size: 70 }))
    const x = 134 + 44 * (row.users.length - 1)
    const color = row.type === 'start' ? green : row.type === 'switch' ? '#a0d3ff' : dim
    let end = x + text(ctx, row.names, x, y + 62, 25, white, 405 - x, 'Bold') + 16
    if (row.type === 'start') {
      bars(ctx, end, y + 52, green)
      end += 36
    }
    text(ctx, row.action, end, y + 61, 22, color)
    if (row.type === 'switch') {
      changeTitle(ctx, row, x, y + 111, 540 - x, white, dim)
    } else {
      const space = row.elapsed ? 174 : 0
      const tx = x + text(ctx, row.title, x, y + 111, 32, white, 540 - space - x, 'Bold')
      if (row.elapsed) {
        icon(ctx, 'clock', tx + 16, y + 91, 21, dim)
        text(ctx, row.elapsed, tx + 45, y + 109, 20, dim, 128)
      }
    }
    y += 148
  }
  card.states.forEach((row, i) => {
    const x = i % 2 ? 445 : 38
    const top = y + Math.floor(i / 2) * 98
    if (i % 2) box(ctx, 408, top + 29, 1, 40, line)
    else box(ctx, 34, top - 1, 762, 1, line)
    slots.push({ source: row.users[0].avatar, x, y: top + 25, size: 48 })
    const labelY = top + (row.elapsed ? 45 : 58)
    const right = x + 65 + text(ctx, row.names, x + 65, labelY, 24, white, 169, 'Bold')
    const color = row.online ? green : dim
    box(ctx, right + 16, labelY - 14, 12, 12, color, 6)
    text(ctx, row.action, right + 38, labelY, 22, color)
    if (row.elapsed) text(ctx, row.detail, x + 65, top + 73, 18, dim, 272)
  })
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

function drawCollection (ctx, card, layout, slots) {
  const { coverWidth: w, coverHeight: h, rowHeight } = layout
  const { columns, games } = card
  const colors = {
    inventory: ['#fffaee', '#f2e5cd', '#382717', '#925128'],
    family: ['#f1fbfc', '#d3ebed', '#123742', '#19695c'],
    wishlist: ['#fff4f8', '#f0ddeb', '#46233b', '#9a3867']
  }
  const [start, end, ink, accent] = colors[card.kind]
  box(ctx, 0, 0, 830, layout.height, gradient(ctx, 830, [0, start], [1, end]))
  slots.push({ source: card.avatar, x: 32, y: 21, size: 54, edge: '#fff' })
  ctx.textAlign = 'right'
  const count = text(ctx, card.count, 798, 59, 25, accent, 345, 'Bold')
  ctx.textAlign = 'left'
  const name = text(ctx, card.name, 101, 59, 28, ink, 525 - count, 'Bold')
  text(ctx, '的' + card.title, 104 + name, 59, 26, ink)
  games.forEach((game, i) => {
    const single = columns === 1
    const n = Math.min(columns, games.length - i + i % columns)
    const x = single ? 32 : (830 - n * (w + 18) + 18) / 2 + i % columns * (w + 18)
    const y = 100 + Math.floor(i / columns) * rowHeight
    slots.push({ source: game.image, x, y, w, h, r: 13 })
    const details = [game.desc, game.detail].filter(Boolean)
    const left = single ? x + w + 30 : x + w / 2
    const baseline = single ? y + h / 2 + 10 - details.length * 15 : y + h + 46
    ctx.textAlign = single ? 'left' : 'center'
    const max = single ? 405 : w
    text(ctx, game.name, left, baseline, single ? 29 : 23, ink, max, 'Bold')
    details.forEach((value, j) => text(ctx, value, left, baseline + 30 * (j + 1), 19, accent, max))
  })
}

export async function render (card, layout) {
  if (!canvasPKG) return Config.tips.makeImageFailedTips
  const { width, height, scale } = layout
  const { canvas, ctx } = createCanvas(Math.ceil(width * scale), Math.ceil(height * scale))
  const signal = AbortSignal.timeout(12000)
  ctx.scale(scale, scale)
  ctx.imageSmoothingQuality = 'high'
  if (card.row) {
    const { row } = card
    const images = {}
    await drawImages(ctx, [{ source: row.image, id: 'cover' }, { source: row.users[0].avatar, id: 'face' }],
      (ctx, image, slot) => { images[slot.id] = image }, signal)
    const draw = card.kind === 'hero' ? drawHero : drawCompact
    draw(ctx, row, images.cover, images.face)
  } else if (card.kind === 'sale') {
    const offers = card.games.map((game, index) => ({ source: game.image, game, y: index * 214 }))
    await drawImages(ctx, offers, drawSale, signal)
  } else {
    const slots = []
    if (card.kind === 'group') drawGroup(ctx, card, layout, slots)
    else drawCollection(ctx, card, layout, slots)
    // 重叠头像按位置顺序绘制，不受下载顺序影响。封面则边加载边绘制。
    await drawImages(ctx, slots, (ctx, image, slot) => {
      if (slot.size) {
        slot.image = image
      } else {
        photo(ctx, image, slot)
      }
    }, signal)
    for (const { size, x, y, image, edge, user } of slots) {
      if (!size) continue
      avatar(ctx, image, x, y, size, edge || '#1c3247')
      if (user?.status) {
        box(ctx, x + size / 2 - 10, y + size - 13, 20, 20, '#1c3247', 10)
        box(ctx, x + size / 2 - 7, y + size - 10, 14, 14, user.status === '已上线' ? '#72efaf' : '#9babb7', 7)
      }
    }
  }
  return toImage(canvas)
}
