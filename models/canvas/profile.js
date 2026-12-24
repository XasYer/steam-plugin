import QRCode from 'qrcode'
import { Version } from '#components'
import { canvasPKG } from './canvas.js'

// 背景、文字层、头像、头像框在静态图与动图中共用同一套坐标。
function layout (playing, color) {
  return {
    width: 800,
    height: playing ? 676 : 560,
    background: { x: 160, y: -8, width: 640, height: 570, color },
    avatar: { x: 52, y: 106, size: 156 },
    frame: { x: 34, y: 88, size: 192 }
  }
}

function text (ctx, value, x, y, size, color, width, font = 'MiSans') {
  ctx.font = `${size}px ${font}`
  ctx.fillStyle = color
  let str = String(value)
  if (width && ctx.measureText(str).width > width) {
    const chars = Array.from(str)
    while (chars.length && ctx.measureText(chars.join('') + '…').width > width) chars.pop()
    str = chars.join('') + '…'
  }
  ctx.fillText(str, x, y)
  return ctx.measureText(str).width
}

function roundRect (ctx, x, y, w, h, radius, fill) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, radius)
  ctx.fillStyle = fill
  ctx.fill()
}

const defaultColor = [30, 55, 89]

// 只采样一次静态预览图，同一张名片的所有帧共用配色。
function sampleColor (background) {
  if (!background) return defaultColor
  const size = 24
  const ctx = canvasPKG.createCanvas(size, size).getContext('2d')
  ctx.drawImage(background, 0, 0, size, size)
  const { data } = ctx.getImageData(0, 0, size, size)
  const rgb = [0, 0, 0]
  let total = 0
  for (let i = 0; i < data.length; i += 4) {
    // 略微提高彩色区域的权重，避免黑边和白色高光冲淡背景色。
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    const weight = data[i + 3] * (40 + Math.max(r, g, b) - Math.min(r, g, b))
    for (let c = 0; c < 3; c++) rgb[c] += data[i + c] * weight
    total += weight
  }
  return total ? rgb.map(v => v / total) : defaultColor
}

function cardTheme (background) {
  const rgb = sampleColor(background)
  const brightness = rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114
  const bright = brightness >= 145
  const mix = (target, amount) => rgb.map(v => Math.round(v + (target - v) * amount))
  const dark = mix(0, 1 - 36 / Math.max(46, brightness))
  const light = mix(255, 0.71)
  const base = bright ? light : dark
  const ink = bright ? mix(0, 0.86) : mix(255, 0.98)
  const foreground = alpha => `rgba(${ink},${alpha})`
  return {
    color: Buffer.from(base).toString('hex'),
    surface: alpha => `rgba(${base},${alpha})`,
    primary: foreground(1),
    secondary: foreground(0.82),
    muted: foreground(0.64),
    line: foreground(0.26),
    panel: `rgba(${base.map((v, i) => Math.round(v * 0.91 + ink[i] * 0.09))},0.89)`,
    accent: `rgb(${bright ? mix(0, 0.68) : mix(255, 0.78)})`,
    online: bright ? '#006785' : '#73dfff',
    playing: bright ? '#236321' : '#aff48e',
    qrInk: `rgb(${dark})`,
    qrPaper: `rgb(${mix(255, 0.87)})`
  }
}

function steamMark (ctx, x, y, theme) {
  ctx.save()
  ctx.translate(x, y)
  ctx.fillStyle = theme.primary
  ctx.beginPath()
  ctx.arc(19, 19, 19, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = theme.surface(1)
  ctx.fill(new canvasPKG.Path2D('M0 20L9 24A6 6 0 0 1 14 22L18 15A7.6 7.6 0 1 1 26 21L19 26A6 6 0 0 1 8 30L2 27Z'))
  ctx.fillStyle = theme.primary
  for (const [cx, cy, r] of [[25.5, 13.5, 5], [13.4, 28, 4.5]]) {
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = theme.surface(1)
  ctx.beginPath()
  ctx.arc(25.5, 13.5, 3.7, 0, Math.PI * 2)
  ctx.fill()
  ctx.fill(new canvasPKG.Path2D('M6 23L15 25A3.4 3.4 0 1 1 12 31L6 28Z'))
  ctx.restore()
}

const paths = {
  pin: 'M20 10C20 16 12 22 12 22S4 16 4 10A8 8 0 1 1 20 10ZM15 10A3 3 0 1 1 9 10A3 3 0 1 1 15 10Z',
  clock: 'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12ZM12 6V12L16 14',
  friend: 'M16 21V19Q16 15 12 15H6Q2 15 2 19V21M13 7A4 4 0 1 1 5 7A4 4 0 1 1 13 7ZM16 10H23M19.5 6.5V13.5',
  calendar: 'M3 6Q3 4 5 4H19Q21 4 21 6V19Q21 21 19 21H5Q3 21 3 19ZM3 10H21M8 2V6M16 2V6M8 15H10',
  play: 'M6 4L20 12L6 20Z'
}

function icon (ctx, name, x, y, size, color) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size / 24, size / 24)
  ctx.lineWidth = 2
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.strokeStyle = color
  ctx.stroke(new canvasPKG.Path2D(paths[name]))
  ctx.restore()
}

function drawBackdrop (ctx, positions, hasBackground, theme) {
  const { width, height, background } = positions
  if (!hasBackground) {
    const glow = ctx.createRadialGradient(604, 64, 0, 604, 64, 380)
    glow.addColorStop(0, '#4279af')
    glow.addColorStop(1, theme.surface(1))
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, width, height)
    ctx.save()
    ctx.globalAlpha = 0.13
    ctx.translate(522, -34)
    ctx.scale(8, 8)
    steamMark(ctx, 0, 0, theme)
    ctx.restore()
  }

  // 从边缘向插画过渡，保留右上方原图和动画。
  const side = ctx.createLinearGradient(background.x, 0, width, 0)
  side.addColorStop(0, theme.surface(1))
  side.addColorStop(0.22, theme.surface(0.94))
  side.addColorStop(0.43, theme.surface(0.75))
  side.addColorStop(0.68, theme.surface(0))
  ctx.fillStyle = side
  ctx.fillRect(0, 0, width, height)

  const fade = ctx.createLinearGradient(0, 180, 0, Math.min(height, background.y + background.height))
  fade.addColorStop(0, theme.surface(0))
  fade.addColorStop(0.38, theme.surface(0.3))
  fade.addColorStop(0.8, theme.surface(0.93))
  fade.addColorStop(1, theme.surface(1))
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, width, height)
}

function drawIdentity (ctx, data, theme) {
  steamMark(ctx, 46, 32, theme)
  text(ctx, 'STEAM', 94, 61, 27, theme.primary, 125, 'Bold')
  ctx.fillStyle = theme.line
  ctx.fillRect(209, 41, 1, 22)
  text(ctx, '玩家名片', 227, 59, 19, theme.secondary)

  ctx.save()
  if (!data.lastTime) ctx.translate(0, 22)
  const x = 244
  const level = Number.isInteger(data.level) ? 'Lv.' + data.level : ''
  const title = data.name || 'Steam 玩家'
  const limit = level ? 318 : 408
  ctx.font = '42px Bold'
  const end = x + Math.min(limit, ctx.measureText(title).width)
  // 长昵称会延伸到原图上，只在文字下方加强遮罩。
  if (end > 410) {
    ctx.save()
    ctx.translate((end + 410) / 2, 140)
    ctx.scale((end - 410) / 2 + 110, 96)
    const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    shade.addColorStop(0.48, theme.surface(0.77))
    shade.addColorStop(1, theme.surface(0))
    ctx.fillStyle = shade
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  ctx.shadowBlur = 6
  ctx.shadowColor = theme.surface(1)
  const nameWidth = text(ctx, title, x, 156, 42, theme.primary, limit, 'Bold')
  ctx.shadowBlur = 0
  if (level) {
    const left = x + Math.ceil(nameWidth) + 18
    ctx.font = '17px Bold'
    const w = Math.ceil(ctx.measureText(level).width) + 24
    roundRect(ctx, left, 126, w, 32, 9, theme.accent)
    text(ctx, level, left + 12, 148, 17, theme.surface(1), w - 22, 'Bold')
  }

  const status = data.gameId ? '游戏中' : data.status
  const color = data.gameId ? theme.playing : data.status === '离线' ? theme.secondary : theme.online
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x + 7, 193, 6, 0, 2 * Math.PI)
  ctx.fill()
  const w = text(ctx, status, x + 24, 201, 22, color, 156, 'Bold')
  if (data.country) {
    const divider = x + w + 44
    ctx.fillStyle = theme.line
    ctx.fillRect(divider, 184, 1, 19)
    icon(ctx, 'pin', divider + 18, 182, 22, theme.secondary)
    text(ctx, data.country, divider + 45, 201, 21, theme.primary, 220)
  }
  if (data.lastTime) {
    ctx.shadowBlur = 3
    icon(ctx, 'clock', x, 226, 20, theme.secondary)
    text(ctx, '最后在线  ' + data.lastTime.slice(0, 16), x + 30, 243, 18, theme.primary)
  }
  ctx.restore()
}

function drawDetails (ctx, data, y, width, theme) {
  ctx.save()
  ctx.translate(48, y)
  if (!data.gameId) {
    const line = ctx.createLinearGradient(0, 0, 480, 0)
    line.addColorStop(0, theme.line)
    line.addColorStop(1, 'transparent')
    ctx.fillStyle = line
    ctx.fillRect(0, 0, 480, 1)
  }

  const offset = data.createTime ? 0 : 24
  icon(ctx, 'friend', 0, 34 + offset, 24, theme.accent)
  text(ctx, '好友代码', 36, 55 + offset, 21, theme.accent, 130, 'Bold')
  const code = String(data.friendCode)
  ctx.textAlign = 'center'
  Array.from(code).forEach((digit, i) => text(ctx, digit, 18 + 39 * i, 124 + offset, 56, theme.primary, 39, 'Bold'))
  ctx.textAlign = 'left'
  if (data.createTime) {
    icon(ctx, 'calendar', 0, 154, 22, theme.secondary)
    const age = data.years > 0 ? '   ·   已加入 ' + data.years + ' 年' : ''
    text(ctx, '注册于  ' + data.createTime.slice(0, 10) + age, 34, 173, 20, theme.secondary)
  }

  // 二维码单独保留四模块静区，底色和码点使用同一张背景的浅色和深色。
  const qr = QRCode.create(`https://steamcommunity.com/profiles/${data.steamId}`).modules
  const scale = Math.floor(128 / (qr.size + 8))
  const size = qr.size * scale
  const padding = 4 * scale + 5 // 额外留出圆角切掉的部分
  const left = width - 96 - size - padding
  const top = 36
  const box = size + padding * 2
  roundRect(ctx, left - padding, top - padding, box, box, 13, theme.qrPaper)
  ctx.fillStyle = theme.qrInk
  for (let row = 0; row < qr.size; row++) {
    for (let col = 0; col < qr.size; col++) {
      if (qr.get(row, col)) ctx.fillRect(left + col * scale, top + row * scale, scale, scale)
    }
  }
  ctx.textAlign = 'center'
  text(ctx, '扫码查看主页', left + size / 2, 177, 17, theme.secondary)
  ctx.restore()
}

export function drawCard (data, gameCover, background, hasVideo) {
  const theme = cardTheme(background)
  const positions = layout(data.gameId, theme.color)
  const { width, height, avatar } = positions
  const layer = canvasPKG.createCanvas(width, height)
  const ctx = layer.getContext('2d')
  drawBackdrop(ctx, positions, background || hasVideo, theme)
  // 头像缺失时显示昵称首字，正常头像会完全覆盖这个占位区域。
  ctx.save()
  roundRect(ctx, avatar.x, avatar.y, avatar.size, avatar.size, 12, theme.line)
  ctx.textAlign = 'center'
  text(ctx, Array.from(data.name || 'S')[0], avatar.x + avatar.size / 2, avatar.y + 104, 74, theme.primary, 134, 'Bold')
  ctx.restore()
  drawIdentity(ctx, data, theme)
  if (data.gameId) {
    roundRect(ctx, 36, 294, width - 72, 102, 17, theme.panel)
    if (gameCover) {
      ctx.save()
      ctx.beginPath()
      ctx.roundRect(46, 304, 176, 82, 10)
      ctx.clip()
      ctx.drawImage(gameCover, 46, 304, 176, 82)
      ctx.restore()
    }
    const x = gameCover ? 246 : 64
    icon(ctx, 'play', x, 315, 19, theme.playing)
    text(ctx, '正在游玩', x + 26, 331, 17, theme.playing)
    text(ctx, data.gameName || 'App ' + data.gameId, x, 371, 27, theme.primary, width - x - 56, 'Bold')
  }
  drawDetails(ctx, data, height - 262, width, theme)
  text(ctx, Version.pluginName + '  /  v' + Version.pluginVersion, 48, height - 22, 15, theme.muted)
  ctx.textAlign = 'right'
  text(ctx, Version.BotName + '  v' + Version.BotVersion, width - 48, height - 22, 15, theme.muted)
  return { layer, positions }
}
