import { paths } from './icons.js'

// 两端共用逻辑像素和绘制顺序。底板、图片、前景分层，下载完成的先画，无需保存整页位图。
export class Sheet {
  constructor (name, width, background) {
    this.name = name
    this.width = width
    this.background = background
    this.panels = []
    this.images = []
    this.items = []
  }

  rect (x, y, w, h, color, r = 0, foreground = false) {
    if (w <= 0 || h <= 0) return
    const list = foreground ? this.items : this.panels
    list.push({ kind: 'rect', x, y, w, h, color, r })
  }

  image (source, x, y, w, h, r = 0, options = {}) {
    this.images.push({ source, x, y, w, h, r, ...options })
  }

  ring (x, y, size, rate, color, track, stroke = 4) {
    const progress = Math.max(0, Math.min(100, Number(rate) || 0))
    this.items.push({ kind: 'ring', x, y, size, rate: progress, color, track, stroke })
  }

  // 文本按中心线定位，缩小到最小字号后省略，账号和金额可单独指定最小字号。
  text (value, x, y, w, size, color, bold = false, align = 'left', min = size, strike = false) {
    if (value == null || value === '' || w <= 0) return
    const label = String(value).replace(/\s+/g, ' ').trim()
    this.items.push({ kind: 'text', label, x, y, w, size, color, bold, align, min, strike })
  }

  icon (name, x, y, size, color, base = '#1a344a') {
    this.items.push({ kind: name === 'steam' ? 'steam' : 'icon', name, path: paths[name], x, y, size, color, base })
  }

  finish (height) {
    this.height = Math.ceil(height)
    return this
  }
}

export function sheetLayout (sheet, renderScale) {
  const { width, height } = sheet
  const scale = Math.min(2, Math.max(0.5, Number(renderScale) / 100 || 1),
    15500 / height, Math.sqrt(16000000 / (width * height)))
  return { ...sheet, scale }
}

export function mix (a, b, ratio) {
  const rgb = [1, 3, 5].map(i => {
    const x = parseInt(a.slice(i, i + 2), 16)
    const y = parseInt(b.slice(i, i + 2), 16)
    return Math.round(x + (y - x) * ratio).toString(16).padStart(2, '0')
  })
  return '#' + rgb.join('')
}

// 预先估算中英文混排的换行位置，避免两种引擎的字体测量差异改变后续卡片的位置。
export function wrapLines (value, width, size, limit) {
  const lines = []
  let line = ''
  let used = 0
  for (const char of String(value)) {
    const unit = /[\u0300-\u036f\ufe00-\ufe0f]/u.test(char) ? 0
      : /[ ilI.,!|':]/.test(char) ? 0.34 : /[a-z0-9]/.test(char) ? 0.58 : /[ -~]/.test(char) ? 0.76 : 1
    if (char === '\n' || used + unit > width / size) {
      if (line.trim()) lines.push(line.trim())
      if (lines.length === limit) {
        lines[limit - 1] += '…'
        return lines
      }
      used = 0
      line = ''
      if (char === '\n') continue
    }
    line += char
    used += unit
  }
  if (line.trim()) lines.push(line.trim())
  return lines
}
