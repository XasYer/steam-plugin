import { fileURLToPath } from 'node:url'
import { Sheet } from './sheet.js'

// 插画与色签在两种模式下保持原色，纸面、正文、分隔线和印章随时间变化。
export const cat = fileURLToPath(new URL('../../resources/help/cat.svg', import.meta.url)).replaceAll('\\', '/')
export const dark = '#282437'
export const tabs = ['#b5e6c9', '#b4d6fc', '#ddc8fa', '#ffb6a5', '#ffe082', '#b1e5e9']
const day = {
  paper: '#fff9e8', panel: '#fffdf6', ink: '#302e30', sub: '#675e54', line: '#dfd5bf',
  muted: '#796b5e', quiet: '#b3a898', off: '#f0ebdf', tint: '#fff4cb',
  keys: ['#126947', '#275f9e', '#935009', '#ab375d', '#7450aa', '#086574']
}
const night = {
  paper: '#25232b', panel: '#302d34', ink: '#fff5d7', sub: '#d5cbbc', line: '#544b4d',
  muted: '#c1b6aa', quiet: '#817984', off: '#423e46', tint: '#4a3e37',
  keys: ['#91e2bc', '#a1d1ff', '#ffce81', '#ffacc4', '#dcbaff', '#97e5eb']
}

export function paper (hour = new Date().getHours()) {
  return hour < 6 || hour >= 18 ? night : day
}

export function page (name, width, hour) {
  const t = paper(hour)
  return { p: new Sheet(name, width, t.paper), t }
}

// 保持耳机猫原始比例。返回插画左侧能容纳文字的右边界。
export function banner (p, height) {
  const w = Math.round(height * 640 / 194)
  p.rect(0, 0, p.width - w + 2, height, { from: '#ffdb76', to: '#ffd064' })
  p.image(cat, p.width - w, 0, w, height)
  p.rect(0, height, p.width, 3, dark)
  return p.width - Math.ceil(w * 0.72)
}

// 图标和标题为第一行，第二行放摘要。较窄的卡片也给猫咪留出固定比例的空间。
export function masthead (p, title, detail, height = 160) {
  const end = banner(p, height)
  const size = Math.min(50, Math.round(height * 0.32))
  const y = Math.round(height * 0.375)
  p.icon('steam', 32, y - size / 2, size, dark, '#ffda72')
  const left = 47 + size
  p.text(title, left, y, end - left, size - 4, dark, true, 'left', 27)
  p.text(detail, 34, Math.round(height * 0.75), end - 34, height < 140 ? 20 : 22, dark, true, 'left', 16)
  return end
}

export function frame (p, t, x, y, w, h, color = t.panel, r = 15) {
  p.rect(x + 3, y + 3, w, h, t.ink, r)
  p.rect(x, y, w, h, t.ink, r)
  p.rect(x + 2, y + 2, w - 4, h - 4, color, r - 2)
}

// 色签和正文共用一圈描边，右侧留给图标或统计数字。
export function chapter (p, t, { x, y, w, h, title, icon, number, color, detail }) {
  frame(p, t, x, y, w, h)
  const fill = color || tabs[(number - 1) % tabs.length]
  p.rect(x + 2, y + 2, w - 4, 56, fill, 13)
  p.rect(x + 2, y + 33, w - 4, 25, fill)
  p.rect(x, y + 58, w, 2, dark)
  p.text(String(number).padStart(2, '0'), x + 12, y + 30, 47, 22, dark, true, 'center')
  p.rect(x + 59, y + 17, 2, 26, dark)
  const labelWidth = detail ? Math.min(w * 0.44, detail.length * 20 + 20) : 0
  p.text(title, x + 76, y + 30, w - 146 - labelWidth, 25, dark, true, 'left', 18)
  if (detail) p.text(detail, x + w - 70 - labelWidth, y + 30, labelWidth, 19, dark, true, 'right', 15)
  p.icon(icon, x + w - 53, y + 14, 32, dark)
}

export function footer (p, t, y, note, inset = 32) {
  p.rect(inset, y - 18, 168, 36, t.ink, 6)
  p.text('steam-plugin', inset, y, 168, 20, t.paper, true, 'center')
  p.text(note, inset + 212, y, p.width - inset * 2 - 212, 19, t.ink, true, 'right', 15)
  return p.finish(y + 41)
}
