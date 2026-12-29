import QRCode from 'qrcode'
import palette from '../../resources/push/palette.cjs'
import { banner, dark, footer, frame, page, paper, tabs } from '../pictures/manual.js'
import { catScene } from '../pictures/catScene.js'
import { canvasPKG } from './canvas.js'
import { box, photo } from './drawing.js'
import { paintSheet } from './sheet.js'

// 头像框尺寸为 Steam 头像的约 1.23 倍。静态图与动图共用同一组坐标。
function layout (playing, bg) {
  return {
    width: 800,
    height: playing ? 766 : 630,
    background: { x: 390, y: 122, width: 376, height: 212, color: bg.slice(1) },
    avatar: { x: 56, y: 159, size: 138 },
    frame: { x: 40, y: 143, size: 170 }
  }
}

function heading (p, data) {
  banner(p, 96)
  p.icon('steam', 32, 26, 44, dark, '#ffda72')
  p.text('玩家名片', 91, 48, 155, 36, dark, true)
  const label = data.gameId ? '游戏中' : data.status || '其他'
  const [icon, color, bg] = {
    游戏中: ['playing', paper.keys[0], tabs[0]],
    在线: ['online', paper.keys[1], '#dfedff'],
    离线: ['offline', '#50627a', '#edf1fb'],
    离开: ['away', paper.keys[2], paper.bg]
  }[label] || ['other', paper.keys[4], '#f6ecff']
  const width = label.length > 2 ? 122 : 103
  p.rect(263, 27, width, 42, bg, 14)
  p.icon(icon, 275, 36, 24, color)
  p.text(label, 304, 48, width - 51, 22, color, true, 'center', 15)
}

function identity (p, data, positions, bg, custom) {
  frame(p, paper, 32, 120, 736, 216, bg)
  if (!custom) catScene(p, 'meadow.svg', data.status !== '离线' || Boolean(data.gameId), 342, 122, 424, 212)
  const { avatar: a } = positions
  const name = data.name || 'Steam 玩家'
  p.rect(a.x - 2, a.y - 2, a.size + 4, a.size + 4, paper.ink, 4)
  p.rect(a.x, a.y, a.size, a.size, paper.panel)
  p.text(Array.from(name)[0], a.x, 228, a.size, 62, paper.ink, true, 'center')
  const level = Number.isInteger(data.level) ? 'Lv.' + data.level : ''
  const location = level || data.country
  const x = 220
  let y = 228 - (data.qqName ? 18 : 0) - (location ? 22 : 0) - (data.lastTime ? 19 : 0)
  p.text(name, x, y, 252, 36, paper.ink, true, 'left', 20)
  if (data.qqName) {
    y += 39
    p.text('QQ　' + data.qqName, x, y, 252, 21, paper.sub, false, 'left', 15)
  }
  if (location) {
    y += 43
    if (level) {
      p.rect(x, y - 16, 85, 32, paper.ink, 8)
      p.text(level, x, y, 85, 18, paper.panel, true, 'center', 13)
    }
    if (data.country) {
      const pin = x + (level ? 99 : 0)
      p.icon('pin', pin, y - 11, 22, paper.ink)
      p.text(data.country, pin + 29, y, 444 - pin, 20, paper.ink, true, 'left', 14)
    }
  }
  if (data.lastTime) {
    p.icon('clock', x, y + 30, 20, paper.sub)
    p.text('最后在线 ' + data.lastTime.slice(0, 16), x + 27, y + 40, 236, 18, paper.sub, false, 'left', 15)
  }
}

function playing (p, data, cover) {
  const bg = palette(cover, true, canvasPKG.createCanvas, 'paper')?.bg || paper.tint
  frame(p, paper, 32, 356, 736, 116, bg)
  const activity = data.richPresence
  const labelY = activity ? 381 : 392
  p.icon('playing', 270, labelY - 13, 25, paper.keys[0])
  p.text('正在游玩', 306, labelY, 400, activity ? 19 : 20, paper.keys[0], true)
  p.text(data.gameName || 'AppID ' + data.gameId, 270, activity ? 414 : 435, 477, activity ? 28 : 29, paper.ink, true, 'left', 16)
  if (activity) p.text(activity, 270, 446, 477, 20, paper.sub, false, 'left', 17)
}

function details (p, data, y) {
  frame(p, paper, 32, y, 736, 190)
  const offset = data.createTime ? 0 : 20
  p.icon('friend', 58, y + 26 + offset, 26, paper.keys[1])
  p.text('好友代码', 96, y + 39 + offset, 260, 23, paper.keys[1], true)
  for (const [i, digit] of Array.from(String(data.friendCode ?? '—')).entries()) {
    p.text(digit, 55 + i * 40, y + 95 + offset, 40, 53, paper.ink, true, 'center')
  }
  if (data.createTime) {
    const years = data.years > 0 ? '　·　已加入 ' + data.years + ' 年' : ''
    p.icon('calendar', 58, y + 139, 22, paper.sub)
    p.text('注册于 ' + data.createTime.slice(0, 10) + years, 91, y + 151, 448, 20, paper.sub, false, 'left', 15)
  }
  p.rect(561, y + 23, 2, 144, paper.line)
  p.text('扫码查看主页', 565, y + 162, 200, 17, paper.sub, true, 'center')
}

// 保留至少四个模块的静区，在浅色底上绘制整数像素，避免缩放模糊码点。
function drawQR (ctx, steamId, cy) {
  const qr = QRCode.create('https://steamcommunity.com/profiles/' + steamId).modules
  const scale = Math.floor(128 / (qr.size + 8))
  const size = qr.size * scale
  const pad = 4 * scale + 5
  const x = 665 - Math.floor(size / 2)
  const y = cy - Math.floor(size / 2)
  box(ctx, x - pad, y - pad, size + 2 * pad, size + 2 * pad, '#ffffff', 12)
  ctx.fillStyle = paper.ink
  for (let row = 0; row < qr.size; row++) {
    for (let col = 0; col < qr.size; col++) {
      if (qr.get(row, col)) ctx.fillRect(x + col * scale, y + row * scale, scale, scale)
    }
  }
}

// 留出背景窗口。静态图用 destination-over 补入，视频在 FFmpeg 中垫在同一层下方。
function cutBackground (ctx, { x, y, width, height }) {
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'
  const fade = ctx.createLinearGradient(x, y, x + width, y)
  fade.addColorStop(0, '#00000000')
  fade.addColorStop(0.2, '#00000016')
  fade.addColorStop(0.54, '#000000ff')
  box(ctx, x, y, width, height, fade, 13)
  ctx.restore()
}

export async function drawCard (data, gameCover, background, hasVideo) {
  const bg = palette(background, true, canvasPKG.createCanvas, 'paper')?.bg || '#e5f5ef'
  const positions = layout(data.gameId, bg)
  const { width, height } = positions
  const { p } = page('profile', width)
  const custom = background || hasVideo
  heading(p, data)
  identity(p, data, positions, bg, custom)
  if (data.gameId) playing(p, data, gameCover)
  const top = height - 274
  details(p, data, top)
  footer(p, paper, height - 41, '玩家名片　·　好友代码与个人主页')

  const layer = canvasPKG.createCanvas(width, height)
  const ctx = layer.getContext('2d')
  await paintSheet(ctx, p)
  if (custom) cutBackground(ctx, positions.background)
  if (data.gameId) photo(ctx, gameCover, { x: 44, y: 366, w: 205, h: 96, r: 10 })
  drawQR(ctx, data.steamId, top + 80)
  return { layer, positions }
}
