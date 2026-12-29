import palette from '../../resources/push/palette.cjs'
import { canvasPKG } from './canvas.js'
import { avatar, box, fit, icon, photo, text } from './drawing.js'

const day = {
  ink: '#142d49', sub: '#385a76', muted: '#5f748c', panel: '#ffffff', line: '#d8e5f1',
  count: '#087254', time: '#215eaf', medal: '#93600d', gold: '#ffefd2'
}
const night = {
  ink: '#f4f8ff', sub: '#c3d5f1', muted: '#bbcee7', panel: '#162740', line: '#2e4058',
  count: '#77f0c8', time: '#97ceff', medal: '#ffdda0', gold: '#40312c'
}

function gradient (ctx, x, y, w, h, ...stops) {
  const g = ctx.createLinearGradient(x, y, x + w, y + h)
  stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color))
  return g
}

function rank (ctx, n, game, color) {
  const x = game ? (n <= 3 ? 11 : 0) : 8
  const y = game ? 0 : 28.5
  const w = game ? (n <= 3 ? 32 : 39) : 27
  const h = game && n <= 3 ? 39 : 34
  if (n <= 3) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + w, y)
    ctx.lineTo(x + w, y + h * 0.8)
    ctx.lineTo(x + w / 2, y + h)
    ctx.lineTo(x, y + h * 0.8)
    ctx.fillStyle = n === 2 ? '#d8e7fe' : '#ffc4a2'
    ctx.fill()
  } else if (game) box(ctx, -10, -10, w + 10, h + 10, '#071220d9', 11)
  ctx.textAlign = 'center'
  text(ctx, n, x + w / 2, y + h / 2 - (n <= 3 ? 3 : 0), game ? 20 : 18, n <= 3 ? '#182134' : color, w - 3, 'Bold')
  ctx.textAlign = 'left'
}

function first (ctx, x, y, color, size) {
  icon(ctx, 'crown', x, y, size + 3, color)
  text(ctx, '榜首', x + size + 10, y + size / 2 + 2, size, color, size * 2 + 2, 'Bold')
}

// 先量出数值宽度，优先完整显示数值和单位，剩余空间留给双昵称。
function amount (ctx, cell, x, y, size, color, max, right = false, pill = false) {
  const unitSize = size === 39 ? 21 : size * 0.68
  const gap = size === 39 ? 9 : 4
  ctx.font = unitSize + 'px MiSans'
  const unitWidth = ctx.measureText(cell.unit).width
  ctx.font = size + 'px Bold'
  const width = Math.min(max, ctx.measureText(cell.value).width)
  const start = right ? x - width - unitWidth - gap : x
  if (pill) box(ctx, start - 10, y - 16, width + unitWidth + gap + 20, 32, '#041220dd', 9)
  fit(ctx, cell.value, start, y, size, color, max)
  text(ctx, cell.unit, start + width + gap, y + (size - unitSize) / 3, unitSize, color)
  return start
}

function gameTitle (ctx, name, x, y, width, size, min) {
  ctx.font = size + 'px Bold'
  const scale = Math.min(1, (width - 2) / ctx.measureText(name).width)
  text(ctx, name, x, y, Math.max(min, size * scale), '#fff', width, 'Bold')
}

function gameCard (ctx, cell, image, colors) {
  const { width: w, height: h, name, banner } = cell
  const lead = cell.rank === 1
  const bg = colors?.bg || '#243a57'
  const accent = colors?.accent || '#c5e0ff'
  box(ctx, 0, 0, w, h, bg, lead ? 20 : 16)
  ctx.clip()
  if (lead) {
    const hero = banner && image && image.width > image.height * 2.5
    const art = hero ? 535 : 485
    photo(ctx, image, { x: w - art, y: 0, w: art, h, alignX: hero ? 0.64 : 0.5, alignY: hero ? 0.5 : 0 })
    box(ctx, w - art - 1, 0, art, h, gradient(ctx, w - art, 0, art * 0.54, 0, bg, bg + '00'))
    box(ctx, 0, 0, w, h, gradient(ctx, 0, 0, w * 0.6, 0, '#161f32', '#161f3200'))
    first(ctx, 28, 20, '#ffe1a0', 19)
    gameTitle(ctx, name, 28, 72, 443, 33, 26)
    amount(ctx, cell, 28, h - 37, 30, accent, 260)
    return
  }
  const art = h - 21
  photo(ctx, image, { x: 0, y: 0, w, h: art })
  box(ctx, 0, 0, w, art, gradient(ctx, 0, art * 0.48, 0, art * 0.52, bg + '00', bg))
  box(ctx, 0, 0, w, h, gradient(ctx, w * 0.45, art, w * 0.55, 21, '#1a283e00', '#1a283e88'))
  rank(ctx, cell.rank, true, '#fff')
  gameTitle(ctx, name, 14, h - 23, w - 26, 21, 17)
  amount(ctx, cell, w - 20, h - 60, 21, accent, 170, true, true)
}

function person (ctx, cell, image, theme, key, colors) {
  const { width: w, height: h, name, steamName } = cell
  const cy = h / 2
  if (cell.rank === 1) {
    box(ctx, 0, 0, w, h, gradient(ctx, 0, 0, w, h, theme.panel, theme.panel, theme.gold), 20)
    box(ctx, 0, 0, w, h, gradient(ctx, 0, 0, w / 2, h, (colors?.accent || '#95b3d1') + '50', theme.panel + '00'), 20)
    ctx.strokeStyle = theme.medal + '59'
    ctx.lineWidth = 1
    ctx.stroke()
    box(ctx, 19, cy - 42, 84, 84, theme.medal, 42)
    avatar(ctx, image, 24, cy - 37, 74, theme.panel)
    first(ctx, w - 88, 20, theme.medal, 17)
    amount(ctx, cell, w - 27, h - 42, 39, theme.medal, 285, true)
    text(ctx, name, 118, cy - (steamName ? 14 : 0), 30, theme.ink, 413, 'Bold')
    if (steamName) text(ctx, steamName, 118, cy + 20, 20, theme.sub, 413)
    return
  }
  if (cell.rule) box(ctx, 13, 0, w - 26, 1, theme.line)
  if (cell.split) box(ctx, 0, 17, 1, h - 34, theme.line)
  rank(ctx, cell.rank, false, theme.muted)
  avatar(ctx, image, 43, cy - 22.5, 45, '#94a9bf66')
  const room = amount(ctx, cell, w - 12, cy, 21, key, 79, true) - 104
  text(ctx, name, 96, cy - (steamName ? 11 : 0), 20, theme.ink, room, 'Bold')
  if (steamName) text(ctx, steamName, 96, cy + 14, 16, theme.muted, room)
}

export function drawBoards (ctx, layout, add) {
  const theme = layout.night ? night : day
  const colors = new Map()
  ctx.save()
  ctx.textBaseline = 'middle'
  for (const board of layout.sections) {
    const key = board.time ? theme.time : theme.count
    const y = board.top + 37
    icon(ctx, board.icon, 35, y - 14, 29, key)
    const end = 88 + text(ctx, board.title, 76, y, 27, theme.ink, 425, 'Bold')
    box(ctx, end, y, 885 - end, 1, gradient(ctx, end, y, 885 - end, 0, theme.line, theme.line + '00'))
    if (board.panel) box(ctx, 32, board.top + board.start, 856, board.panel, theme.panel, 18)
    for (const cell of board.cells) {
      const src = board.isGame ? cell.image : cell.avatar
      add(src, image => {
        if ((board.isGame || cell.rank === 1) && !colors.has(src)) {
          colors.set(src, palette(image, true, canvasPKG.createCanvas, true))
        }
        ctx.save()
        ctx.textBaseline = 'middle'
        ctx.translate(32 + cell.left, board.top + cell.top)
        if (board.isGame) gameCard(ctx, cell, image, colors.get(src))
        else person(ctx, cell, image, theme, key, colors.get(src))
        ctx.restore()
      }, cell.fallback)
    }
  }
  box(ctx, 33, layout.height - 64, 854, 1, theme.line)
  text(ctx, 'steam-plugin', 33, layout.height - 36, 16, theme.muted, 200, 'Bold')
  ctx.textAlign = 'right'
  text(ctx, '群内累计统计　·　时长单位为小时', 887, layout.height - 36, 16, theme.muted)
  ctx.restore()
}
