// 以全角字符宽度为单位换行，优先保留英文单词、年份和行尾标点。
export function wrapWords (value, limit, maxLines) {
  const lines = []
  let line = ''
  let used = 0
  for (const word of value.match(/[a-zA-Z0-9-]{1,20}(?: \d{1,4}\b)?|./gu) || []) {
    const size = /^[\x20-\x7e]+$/.test(word) ? word.length * 0.59 : 1
    if (used + size > limit && line.trim() && !/^[，。！？、：；）》」】,.!?]/.test(word)) {
      if (lines.length === maxLines - 1) return [...lines, line.trim() + '…']
      lines.push(line.trim())
      line = ''
      used = 0
    }
    line += word
    used += size
  }
  if (line.trim()) lines.push(line.trim())
  return lines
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
