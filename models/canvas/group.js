import { join } from 'node:path'
import { Config, Version } from '#components'
import { canvasPKG, createCanvas, drawImages, toImage } from './canvas.js'
import { avatar, bars, box, icon, photo, statusDot, steamMark, text } from './drawing.js'

const ink = '#142d49'
const muted = '#5f748c'
const line = '#d6e2ef'
const white = '#f4f8ff'

function gradient (ctx, x, y, dx, dy, ...colors) {
  const fill = ctx.createLinearGradient(x, y, x + dx, y + dy)
  colors.forEach((color, i) => fill.addColorStop(i / (colors.length - 1), color))
  return fill
}

function center (ctx, label, x, y, size, color, width) {
  ctx.textAlign = 'center'
  text(ctx, label, x, y, size, color, width, 'Bold')
  ctx.textAlign = 'left'
}

function header (ctx, page, layout, banner) {
  const { playing, active, gameCount, total } = page
  const main = playing ? white : ink
  const sub = playing ? '#c3d5f1' : '#385a76'
  if (banner) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, 920, 185)
    ctx.clip()
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(banner, 200, 0, 720, 192)
    ctx.restore()
  }
  steamMark(ctx, 36, 39, main, playing ? '#1e3554' : '#dcf6fe', 50)
  text(ctx, layout.title, 103, 81, 44, main, 400, 'Bold')
  icon(ctx, 'clock', 38, 119, 24, sub)
  text(ctx, page.time, 73, 139, 23, sub, 82, 'Bold')
  box(ctx, 156, 128, 6, 6, sub, 3)
  if (!playing) {
    text(ctx, total + ' 个 Steam 账号', 180, 139, 23, sub, 330, 'Bold')
  } else if (active) {
    let x = 179 + text(ctx, active + ' 人', 179, 139, 26, '#68efb8', 130, 'Bold')
    x += text(ctx, ' 正在玩 ', x, 139, 23, sub)
    x += text(ctx, gameCount + ' 款', x, 139, 26, main, 130, 'Bold')
    text(ctx, ' 游戏', x, 139, 23, sub)
  } else {
    text(ctx, '暂无群友在玩游戏', 179, 139, 23, sub)
  }
  if (layout.number) {
    box(ctx, 777, 16, 111, 35, '#101c33cc', 14)
    center(ctx, layout.number, 832, 41, 20, white, 106)
  }
}

function portrait (ctx, image, user, x, y, ring, size = ring ? 58 : 60) {
  const color = ring ? user.tone.light : user.tone.color
  const border = ring ? '#14223b' : '#ffffff'
  avatar(ctx, image, x, y, size, border)
  if (ring) {
    ctx.beginPath()
    ctx.arc(x + 29, y + 29, 32.5, 0.99, Math.PI * 2 + 0.27)
    ctx.strokeStyle = color + '9e'
    ctx.lineWidth = 2
    ctx.stroke()
  }
  statusDot(ctx, x + size * 0.865, y + size * 0.847, color, border, 8, 3)
}

function gameCover (ctx, image, card) {
  const { left: x, top: y, width, height, bg, accent, badgeWidth, wide, name, label } = card
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, card.compact ? 16 : 20)
  ctx.clip()
  if (card.compact) {
    const h = card.coverHeight
    photo(ctx, image, { x, y, w: width, h })
    box(ctx, x, y + h * 0.6, width, h * 0.4, gradient(ctx, x, y + h * 0.6, 0, h * 0.4, bg + '00', bg))
    text(ctx, name, x + 13, y + h + 25, card.titleSize, white, width - 26, 'Bold')
  } else if (wide) {
    // 长名单放在封面下方，异步到达的图片不会覆盖玩家头像。
    const h = card.roster ? 174 : 248
    if (image) photo(ctx, image, { x: x + 430, y, w: 426, h, alignX: 1 })
    else steamMark(ctx, x + 570, y + h * 0.17, '#ffffff38', bg, h * 0.66)
    box(ctx, x + 429, y, 141, h, gradient(ctx, x + 432, y, 138, 0, bg, bg + '00'))
    if (card.roster) box(ctx, x + 430, y + 100, 426, 75, gradient(ctx, x, y + 100, 0, 74, bg + '00', bg))
    const top = y + (card.players.length <= 3 || card.roster ? 22 : 0)
    text(ctx, name, x + 27, top + 61, 33, white, 377, 'Bold')
    bars(ctx, x + 28, top + 93, accent)
    text(ctx, label + '正在玩', x + 63, top + 103, 22, accent, 320, 'Bold')
  } else {
    photo(ctx, image, { x, y, w: width, h: 197 })
    box(ctx, x, y + 65, width, 132, gradient(ctx, x, y + 65, 0, 132, bg + '00', bg + '29', bg + 'd3', bg))
    text(ctx, name, x + 18, y + 183, 30, '#fff', width - badgeWidth - 52, 'Bold')
    const bx = x + width - 18 - badgeWidth
    box(ctx, bx, y + 153, badgeWidth, 36, '#051522cf', 12)
    bars(ctx, bx + 9, y + 171, accent)
    text(ctx, label, bx + 40, y + 179, 20, accent, badgeWidth - 42, 'Bold')
  }
  ctx.restore()
}

function drawPlaying (ctx, layout, add) {
  for (const card of layout.cards) {
    const { left, top, width, height, bg, wide, compact, coverHeight = 197 } = card
    box(ctx, left, top, width, height, wide ? bg : gradient(ctx, left, top + coverHeight, width, height - coverHeight, bg, '#1a283e'), compact ? 16 : 20)
    add(card.image, image => gameCover(ctx, image, card))
    for (const player of card.players) {
      const x = left + player.left
      const y = top + player.top
      add(player.user.avatar, image => avatar(ctx, image, x, y, compact ? 36 : 44, '#ffffff88'))
      if (compact) text(ctx, player.user.name, x + 45, y + 25, 19, '#d4e1f3', player.width - 48, 'Bold')
      else text(ctx, player.user.name, x + 54, y + 30, 22, white, player.width - 57, 'Bold')
    }
  }
  const { others, top } = layout
  if (!others.length) return
  icon(ctx, 'group', 35, top + 24, 28, '#bbcee7')
  text(ctx, '未在游戏中', 76, top + 49, 27, white, 146, 'Bold')
  box(ctx, 224, top + 22, 46, 34, '#253952', 17)
  center(ctx, others.length, 247, top + 47, 21, '#c1d8f4', 45)
  box(ctx, 289, top + 39, 598, 1, '#b2cce344')
  others.forEach((user, i) => {
    const x = 41 + (i % 4) * 217
    const y = top + 89 + Math.floor(i / 4) * 98
    add(user.avatar, image => portrait(ctx, image, user, x, y, true))
    text(ctx, user.name, x + 78, y + 22, 25, white, 121, 'Bold')
    text(ctx, user.tone.label, x + 78, y + 53, 20, user.tone.light, 121, 'Bold')
  })
}

function stateIcon (ctx, state, x, y, size, color) {
  if (state === 'online') {
    box(ctx, x + size / 6, y + size / 6, size * 2 / 3, size * 2 / 3, color, size / 3)
  } else if (state === 'offline') {
    for (const dx of [6, 18]) box(ctx, x + dx, y + 5, 6, 20, color, 2)
  } else {
    icon(ctx, state, x, y, size, color)
  }
}

function drawMember (ctx, cell, y, height, add) {
  const { user, compact, width, coverWidth } = cell
  const { tone, game, name, steamName } = user
  const x = 32 + cell.left
  const cy = y + height / 2
  if (cell.top) box(ctx, x + 16, y, width - 32, 1, line)
  if (cell.left) box(ctx, x, y + 12, 1, height - 24, line)
  const size = compact ? 52 : 60
  add(user.avatar, image => portrait(ctx, image, user, x + (compact ? 14 : 20), cy - size / 2, false, size))

  const showSteam = name !== steamName
  if (compact) {
    const max = width - 92
    const used = text(ctx, name, x + 78, y + 33, 22, ink, showSteam ? max * 0.55 : max, 'Bold')
    if (showSteam) text(ctx, steamName, x + 86 + used, y + 33, 16, muted, max - used - 8)
  } else {
    const max = width - (game ? coverWidth + 132 : user.last ? 258 : 236)
    text(ctx, name, x + 96, cy + (showSteam ? -5 : 9), 25, ink, max, 'Bold')
    if (showSteam) text(ctx, steamName, x + 96, cy + 24, 19, muted, max)
  }

  const centerY = compact ? y + 60 : cy
  if (game) {
    const w = coverWidth
    const h = compact ? 34 : 60
    const r = compact ? 9 : 11
    const bx = compact ? x + 78 : x + width - 20 - w
    const by = centerY - h / 2
    add(game.image, image => {
      photo(ctx, image, { x: bx, y: by, w, h, r })
      box(ctx, bx, by, w, h, gradient(ctx, bx, by, 0, h, '#03102280', '#031022e6'), r)
      center(ctx, game.name, bx + w / 2, centerY + 8, compact ? 19 : 22, '#fff', w - 10)
    })
  } else if (user.state === 'offline') {
    ctx.textAlign = compact ? 'left' : 'right'
    text(ctx, user.last || tone.label, compact ? x + 78 : x + width - 20, centerY + 8, compact ? 18 : 20, muted, 135)
    ctx.textAlign = 'left'
  } else {
    const bx = compact ? x + 78 : x + width - 116
    const h = compact ? 30 : 36
    box(ctx, bx, centerY - h / 2, compact ? 79 : 96, h, tone.bg, h / 3)
    stateIcon(ctx, user.state, bx + (compact ? 9 : 12), centerY - 10, 20, tone.ink)
    text(ctx, tone.label, bx + (compact ? 33 : 39), centerY + 8, compact ? 18 : 21, tone.ink, 56, 'Bold')
  }
}

function drawStats (ctx, page, layout) {
  const width = 856 / page.stats.length
  box(ctx, 32, 185, 856, 102, '#fff', 22)
  page.stats.forEach(({ key, tone, count }, i) => {
    const x = 32 + i * width
    if (i) box(ctx, x, 212, 1, 48, line)
    const pad = layout.dense ? 18 : 23
    box(ctx, x + pad, 211, 48, 48, tone.bg, 16)
    stateIcon(ctx, key, x + pad + 9, 220, 30, tone.ink)
    text(ctx, tone.label, x + pad + 60, layout.dense ? 227 : 245, layout.dense ? 19 : 22, muted, 70, 'Bold')
    if (!layout.dense) ctx.textAlign = 'right'
    text(ctx, count, layout.dense ? x + pad + 60 : x + width - pad, layout.dense ? 260 : 248, layout.dense ? 28 : 34, ink, 90, 'Bold')
    ctx.textAlign = 'left'
  })
}

function drawStatus (ctx, page, layout, add) {
  if (layout.showStats) drawStats(ctx, page, layout)
  for (const { cells, title, top, height, rowHeight } of layout.sections) {
    let end = 35 + text(ctx, title, 35, top + 51, 29, ink, 365, 'Bold')
    end += 15 + text(ctx, cells.length + ' 人', end + 15, top + 49, 21, muted)
    box(ctx, end + 18, top + 41, 866 - end, 1, line)
    const y = top + 73
    box(ctx, 32, y, 856, height, '#fff', 20)
    for (const cell of cells) drawMember(ctx, cell, y + cell.top, rowHeight, add)
  }
}

export async function render (page, layout) {
  if (!canvasPKG) return Config.tips.makeImageFailedTips
  const { width, height, scale } = layout
  const { canvas, ctx } = createCanvas(Math.ceil(width * scale), Math.ceil(height * scale))
  ctx.scale(scale, scale)
  ctx.imageSmoothingQuality = 'high'
  const bg = page.playing ? '#0e182b' : '#eff5fb'
  box(ctx, 0, 0, width, height, bg)
  box(ctx, 0, 0, width, 320, gradient(ctx, 0, 0, 0, 320, page.playing ? '#101c33' : '#e6f5ff', bg))
  const glow = ctx.createRadialGradient(214, -30, 0, 214, -30, 382)
  glow.addColorStop(0, page.playing ? '#274a7bd7' : '#cdfafdc9')
  glow.addColorStop(1, page.playing ? '#274a7b00' : '#cdfafd00')
  box(ctx, 0, 0, width, 360, glow)

  // 同一页相同的游戏封面和头像仅解码一次，完成后直接绘制到所有位置。
  const slots = new Map()
  function add (source, draw) {
    if (!slots.has(source)) slots.set(source, { source, draws: [] })
    slots.get(source).draws.push(draw)
  }
  add(join(Version.pluginPath, 'resources', 'group', layout.banner), image => header(ctx, page, layout, image))
  if (page.playing) drawPlaying(ctx, layout, add)
  else drawStatus(ctx, page, layout, add)
  await drawImages(ctx, [...slots.values()], (ctx, image, slot) => {
    for (const draw of slot.draws) draw(image)
  }, AbortSignal.timeout(12000))
  return toImage(canvas)
}
