import { join } from 'node:path'
import pushPalette from '../../resources/push/palette.cjs'
import { Config, Version } from '#components'
import { canvasPKG, createCanvas, drawImages, toImage } from './canvas.js'
import { avatar, bars, box, icon, photo, statusDot, steamMark, text } from './drawing.js'

function gradient (ctx, width, ...stops) {
  const fill = ctx.createLinearGradient(0, 0, width, 0)
  for (const [position, color] of stops) fill.addColorStop(position, color)
  return fill
}

function statusBadge (ctx, label, x, centerY, tone, large = false) {
  const size = large ? 23 : 20
  const height = large ? 38 : 34
  const padding = large ? 14 : 12
  ctx.font = `${size}px Bold`
  const width = ctx.measureText(label).width + padding * 2
  box(ctx, x, centerY - height / 2, width, height, tone.bg, 12)
  ctx.lineWidth = 1
  ctx.strokeStyle = tone.color + '40'
  ctx.stroke()
  text(ctx, label, x + padding, centerY + size * 0.36, size, tone.color, width, 'Bold')
}

function drawHero (ctx, row, cover, face, tone) {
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
  avatar(ctx, face, 33, 26, 54, '#ffffff88')
  if (row.status) statusDot(ctx, 79, 72, tone.color, tone.bg)
  const { steamName } = row.users[0]
  const y = steamName ? 48 : 63
  const x = 104 + text(ctx, row.names, 104, y, 28, ink, 170, 'Bold')
  if (row.type === 'start') bars(ctx, x + 19, y - 10, accent)
  else box(ctx, x + 22, y - 17, 14, 14, accent, 3)
  text(ctx, row.action, x + 54, y - 2, 23, accent, 90, 'Bold')
  if (steamName) text(ctx, 'Steam · ' + steamName, 104, 77, 19, muted, 284)
  ctx.font = '44px Bold'
  const size = Math.max(29, Math.min(44, 44 * 367 / ctx.measureText(row.title).width))
  text(ctx, row.title, 31, 141, size, ink, 368, 'Bold')
  steamMark(ctx, 33, 171, muted, bg, 26)
  const detail = text(ctx, row.detail, 71, 192, 21, muted, row.status ? 251 : 347)
  if (row.status) statusBadge(ctx, row.status, 71 + detail + 12, 184, tone)
}

function changeTitle (ctx, row, x, y, width, ink, muted) {
  const prev = text(ctx, row.previous, x, y, 27, muted, (width - 48) / 2, 'Bold')
  text(ctx, '→', x + prev + 10, y, 27, muted, 32, 'Bold')
  text(ctx, row.title, x + prev + 48, y, 29, ink, width - prev - 48, 'Bold')
}

function drawPresence (ctx, row, scene, face, theme) {
  const { bg, ink, muted, color, chip, nameSize, durationSize } = theme
  const edge = pushPalette(face, false, canvasPKG.createCanvas)?.edge || '#dbe4ed'
  box(ctx, 0, 0, 830, 204, bg)
  if (scene) {
    ctx.save()
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(scene, 350, 0, 480, 204)
    ctx.restore()
  }
  const glow = ctx.createRadialGradient(70, 16, 0, 70, 16, 305)
  glow.addColorStop(0, edge + (row.online ? '88' : '27'))
  glow.addColorStop(1, edge + '00')
  box(ctx, 0, 0, 375, 204, glow)

  avatar(ctx, face, 40, 49, 106, '#ffffffaa')
  ctx.save()
  const ring = ctx.createLinearGradient(31, 40, 155, 164)
  ring.addColorStop(0, color)
  ring.addColorStop(1, color + '44')
  ctx.strokeStyle = ring
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  ctx.setLineDash([140, 14, 25, 14, 138, 59])
  ctx.lineDashOffset = -70
  ctx.beginPath()
  ctx.arc(93, 102, 62, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
  statusDot(ctx, 140, 142, color, bg, 11, 5)

  const { steamName } = row.users[0]
  ctx.save()
  if (steamName) ctx.translate(0, -19)
  const x = 181 + text(ctx, row.names, 181, 78 + nameSize * 0.4, nameSize, ink, 220, 'Bold') + 18
  box(ctx, x, 55, 132, 46, chip, 16)
  if (row.online) bars(ctx, x + 14, 78, color)
  else {
    box(ctx, x + 18, 69, 6, 18, color, 2)
    box(ctx, x + 29, 69, 6, 18, color, 2)
  }
  text(ctx, row.action, x + 46, 87, 25, color, 82, 'Bold')
  if (steamName) {
    text(ctx, 'Steam · ' + steamName, 181, 132, 22, muted, 354)
    ctx.translate(0, 38)
  }
  steamMark(ctx, 181, 122, muted, bg, 26)
  text(ctx, row.time, 219, 144, 25, muted, 81, 'Bold')
  if (row.elapsed) {
    box(ctx, 303, 132, 6, 6, muted, 3)
    text(ctx, row.online ? '此前离线' : '本次在线', 326, 143, 22, muted)
    text(ctx, row.elapsed, 423, 135 + durationSize * 0.36, durationSize, muted, 171, 'Bold')
  }
  ctx.restore()
}

function drawSwitch (ctx, row, cover, face, tone) {
  const { bg, edge, ink, muted } = pushPalette(face, false, canvasPKG.createCanvas) || {
    bg: '#eef2f6', edge: '#dbe4ed', ink: '#232b43', muted: '#535f78'
  }
  box(ctx, 0, 0, 830, 152, gradient(ctx, 830, [0, bg], [1, edge]))
  avatar(ctx, face, 24, 24, 104, '#ffffff88', 24)
  statusDot(ctx, 121, 120, tone.color, bg, 10, 4)
  const maxName = row.status ? 150 : 243
  const { steamName } = row.users[0]
  const y = steamName ? 43 : 57
  const x = 153 + text(ctx, row.names, 153, y, 29, ink, maxName, 'Bold') + 16
  const action = text(ctx, row.action, x, y - 2, 23, muted)
  if (row.status) statusBadge(ctx, row.status, x + action + 12, y - 11, tone, true)
  if (steamName) text(ctx, 'Steam · ' + steamName, 153, 75, 19, muted, 390)
  changeTitle(ctx, row, 153, steamName ? 122 : 110, 390, ink, muted)
  photo(ctx, cover, { x: 567, y: 19, w: 241, h: 113, r: 14 })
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
    if (row.users.length > 1) {
      // 同玩时按玩家分列，长昵称只截断自己的列，保留头像与两个名字的对应关系。
      const width = 500 / row.users.length
      row.users.forEach((user, i) => {
        const left = 38 + width * i
        slots.push({ source: user.avatar, x: left, y: y + 21, size: 48, online: user.online })
        text(ctx, user.name, left + 62, y + (user.steamName ? 40 : 54), 22, white, width - 74, 'Bold')
        if (user.steamName) text(ctx, user.steamName, left + 62, y + 66, 17, dim, width - 74)
      })
      bars(ctx, 38, y + 107, green)
      text(ctx, row.action, 74, y + 115, 22, green)
      text(ctx, row.title, 155, y + 118, 32, white, 385, 'Bold')
      y += 148
      continue
    }
    const { avatar, online, steamName } = row.users[0]
    slots.push({ source: avatar, x: 38, y: y + 39, size: 70, online })
    const x = 134
    const labelY = y + (steamName ? 44 : 62)
    const gameY = y + (steamName ? 121 : 111)
    const color = row.type === 'start' ? green : row.type === 'switch' ? '#a0d3ff' : dim
    let end = x + text(ctx, row.names, x, labelY, 25, white, 405 - x, 'Bold') + 16
    if (row.type === 'start') {
      bars(ctx, end, labelY - 10, green)
      end += 36
    }
    text(ctx, row.action, end, labelY - 1, 22, color)
    if (steamName) text(ctx, 'Steam · ' + steamName, x, y + 75, 19, dim, 390)
    if (row.type === 'switch') {
      changeTitle(ctx, row, x, gameY, 540 - x, white, dim)
    } else {
      const space = row.elapsed ? 174 : 0
      const tx = x + text(ctx, row.title, x, gameY, 32, white, 540 - space - x, 'Bold')
      if (row.elapsed) {
        icon(ctx, 'clock', tx + 16, gameY - 20, 21, dim)
        text(ctx, row.elapsed, tx + 45, gameY - 2, 20, dim, 128)
      }
    }
    y += 148
  }
  card.states.forEach((row, i) => {
    const x = i % 2 ? 445 : 38
    const top = y + Math.floor(i / 2) * 98
    if (i % 2) box(ctx, 408, top + 29, 1, 40, line)
    else box(ctx, 34, top - 1, 762, 1, line)
    slots.push({ source: row.users[0].avatar, x, y: top + 25, size: 48, online: row.online })
    const { steamName } = row.users[0]
    const labelY = top + (row.elapsed ? 45 : 58) - (steamName ? 12 : 0)
    const right = x + 65 + text(ctx, row.names, x + 65, labelY, 24, white, 169, 'Bold')
    const tone = row.online ? layout.status.online : layout.status.offline
    statusBadge(ctx, row.status, right + 16, labelY - 9, tone)
    if (steamName) text(ctx, 'Steam · ' + steamName, x + 65, labelY + 27, 17, dim, 272)
    if (row.elapsed) text(ctx, row.detail, x + 65, top + (steamName ? 83 : 78), 18, dim, 272)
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
  const { width, coverWidth: w, coverHeight: h, rowHeight } = layout
  const single = card.columns === 1
  const colors = {
    inventory: ['#fffaee', '#f2e5cd', '#382717', '#925128'],
    family: ['#f1fbfc', '#d3ebed', '#123742', '#19695c'],
    wishlist: ['#fff4f8', '#f0ddeb', '#46233b', '#9a3867']
  }
  const [start, end, ink, accent] = colors[card.kind]
  box(ctx, 0, 0, width, layout.height, gradient(ctx, width, [0, start], [1, end]))
  slots.push({ source: card.avatar, x: 32, y: 21, size: 54, edge: '#fff' })
  ctx.textAlign = 'right'
  const count = text(ctx, card.count, width - 32, 59, 25, accent, 345, 'Bold')
  ctx.textAlign = 'left'
  const titleY = card.steamName ? 45 : 59
  const name = text(ctx, card.name, 101, titleY, 28, ink, width - 305 - count, 'Bold')
  text(ctx, '的' + card.title, 104 + name, titleY, 26, ink)
  if (card.steamName) text(ctx, 'Steam · ' + card.steamName, 101, 74, 19, accent, width - 165 - count)
  ctx.textAlign = single ? 'left' : 'center'
  for (const [row, games] of layout.rows.entries()) {
    const startX = single ? 32 : (width - games.length * (w + 18) + 18) / 2
    const y = 100 + row * rowHeight
    for (const [col, game] of games.entries()) {
      const x = startX + col * (w + 18)
      slots.push({ source: game.image, x, y, w, h, r: 13 })
      const details = [game.desc, game.detail].filter(Boolean)
      const left = single ? x + w + 30 : x + w / 2
      const baseline = single ? y + h / 2 + 10 - details.length * 15 : y + h + 46
      const max = single ? 405 : w
      text(ctx, game.name, left, baseline, single ? 29 : 23, ink, max, 'Bold')
      details.forEach((value, j) => text(ctx, value, left, baseline + 30 * (j + 1), 19, accent, max))
    }
  }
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
    const { presence, status } = layout
    const cover = presence ? join(Version.pluginPath, 'resources', 'push', 'scenes', presence.image) : row.image
    const images = {}
    await drawImages(ctx, [{ source: cover, id: 'cover' }, { source: row.users[0].avatar, id: 'face' }],
      (ctx, image, slot) => { images[slot.id] = image }, signal)
    const draw = presence ? drawPresence : card.kind === 'hero' ? drawHero : drawSwitch
    draw(ctx, row, images.cover, images.face, presence || (row.online === false ? status.offline : status.online))
  } else if (card.kind === 'sale') {
    const offers = card.games.map((game, index) => ({ source: game.image, game, y: index * 214 }))
    await drawImages(ctx, offers, drawSale, signal)
  } else {
    const slots = []
    if (card.kind === 'group') drawGroup(ctx, card, layout, slots)
    else drawCollection(ctx, card, layout, slots)
    await drawImages(ctx, slots, (ctx, image, slot) => {
      const { size, x, y, edge, online } = slot
      if (!size) return photo(ctx, image, slot)
      avatar(ctx, image, x, y, size, edge || '#1c3247')
      if (online != null) {
        const { color } = online ? layout.status.online : layout.status.offline
        const offset = Math.round(size * 0.85)
        statusDot(ctx, x + offset, y + offset, color, '#1c3247')
      }
    }, signal)
  }
  return toImage(canvas)
}
