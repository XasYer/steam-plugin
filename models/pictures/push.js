import { fileURLToPath } from 'node:url'
import { banner, dark, footer, frame, page, paper } from './manual.js'
import { portrait } from './group.js'

// 通知只用一行标题，给头像、封面和本次动态留出空间。
function notice (key, title, detail, width) {
  const { p } = page('push-' + key, width)
  const end = banner(p, 78)
  p.icon('steam', 32, 20, 38, dark, '#ffda72')
  const x = 98 + title.length * 32
  p.text(title, 86, 39, x - 86, 32, dark, true)
  p.rect(x + 6, 26, 2, 26, '#916035')
  p.text(detail, x + 27, 40, end - x - 27, 22, dark, true, 'left', 16)
  return p
}

function status (p, row, tone, x, cy, width = 115) {
  const { status, online } = row
  if (!status) return
  const { color, bg } = tone
  const size = width >= 110 ? 22 : 18
  const h = size + 18
  p.rect(x, cy - h / 2, width, h, bg, 13, true)
  p.icon(online ? 'online' : 'offline', x + 10, cy - size / 2, size, color)
  p.text(status, x + size + 14, cy, width - size - 22, size, color, true, 'center', 15)
}

function presence (row, layout) {
  const { width, height, presence: theme } = layout
  const p = notice('presence', '好友动态', row.time, width)
  const user = row.users[0]
  const scene = fileURLToPath(new URL('../../resources/push/scenes/' + theme.image, import.meta.url)).replaceAll('\\', '/')
  frame(p, paper, 32, 102, width - 64, 154, theme.bg)
  p.image(scene, width - 387, 104, 353, 150, 13, { pixel: true })
  portrait(p, { ...user, tone: theme }, 57, 132, 94)
  const y = 179 - (user.steamName ? 19 : 0) - (row.elapsed ? 20 : 0)
  const w = Math.min(166, Array.from(row.names).length * 32 + 4)
  p.text(row.names, 176, y, w, 31, paper.ink, true, 'left', 19)
  status(p, row, row.online ? layout.status.online : layout.status.offline, 188 + w, y)
  p.text(user.steamName, 176, y + 39, 300, 21, paper.sub, false, 'left', 16)
  if (row.elapsed) {
    const cy = user.steamName ? 218 : 201
    p.icon('clock', 176, cy - 11, 22, paper.sub)
    p.text(row.detail, 207, cy, 287, theme.durationSize, paper.ink, true, 'left', 16)
  }
  return footer(p, paper, height - 41, '好友动态　·　上下线通知')
}

export function pushSheet ({ card, layout }) {
  if (layout.presence) return presence(card.row, layout)
}
