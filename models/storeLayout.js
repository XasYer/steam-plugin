// 两个渲染器共用断行和区块位置，图片到达后可以直接落在预留区域。
export function wrap (value, limit, maxLines) {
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

function searchLayout ({ games, count, keyword }) {
  const totals = new Map()
  let y = 220
  const cards = games.map(game => {
    const { kind, parent, hero, tags, name } = game
    totals.set(kind, (totals.get(kind) || 0) + 1)
    const title = wrap(name, hero ? 10 : 17, hero ? 2 : 3)
    const subtitle = parent ? '需要本体《' + parent.name + '》' : tags.slice(0, hero ? 2 : 3).join(' · ')
    const height = hero ? 240 + (title.length - 1) * 48 : 116 + (title.length - 1) * 28
    const top = y
    y += height + 15
    return { ...game, top, height, title, subtitle }
  })
  return {
    cards, height: y - 15 + 85,
    keyword: wrap(keyword, 17, 1)[0],
    tally: Array.from(totals, ([name, n]) => n + ' 款' + (name === 'DLC' ? ' DLC' : name)).join('   /   '),
    total: '共 ' + count + ' 项结果' + (games.length < count ? '，展示 ' + games.length + ' 项' : '')
  }
}

function detailLayout ({ game, hero, description, facts, shots, platforms }) {
  const title = wrap(game.name, 17, 3)
  const tags = []
  let x = 52
  for (const tag of game.tags) {
    const width = Math.min(200, Array.from(tag).length * 15 + 20)
    if (x + width > 750) break
    tags.push({ name: tag, x, width })
    x += width + 8
  }
  const art = 245
  const mast = 151 + art + 24 + title.length * 48 + (tags.length ? 40 : 0)
  const stats = mast + 19 + (game.parent ? 102 : 0)
  const lines = wrap(description, 36, 6)
  const copy = stats + 124
  const gallery = copy + (lines.length ? 18 + lines.length * 31 : 0)
  const shotWidth = shots.length === 3 ? 236 : shots.length === 2 ? 360 : 472
  const shotHeight = Math.round(shotWidth * 9 / 16)
  const pictures = shots.map((source, i) => ({
    source, x: shots.length === 1 ? (800 - shotWidth) / 2 : 32 + i * (shotWidth + (shots.length === 3 ? 14 : 16)),
    y: gallery, w: shotWidth, h: shotHeight
  }))
  const factsTop = gallery + (shots.length ? shotHeight + 18 : 0)
  let y = factsTop + 12
  const info = facts.map(([label, value]) => {
    const lines = wrap(value, 33, 3)
    const top = y
    y += lines.length * 27 + 10
    return { label, lines, top }
  })
  const platformRow = platforms.systems || platforms.chinese ? { ...platforms, top: y } : null
  if (platformRow) y += 37
  const bottom = info.length || platformRow ? y + 12 : factsTop - 18
  const heading = (game.kind === 'DLC' ? 'DLC ' : game.kind) + '详情'
  return { game, hero, heading, title, tags, art, mast, stats, copy, lines, pictures, factsTop, info, platformRow, height: bottom + 85 }
}

export function storeLayout (data, renderScale) {
  const layout = data.games ? searchLayout(data) : detailLayout(data)
  const width = 800
  const scale = Math.min(2, Math.max(0.5, Number(renderScale) / 100 || 1), 15500 / layout.height,
    Math.sqrt(16000000 / (width * layout.height)))
  const region = data.country === 'CN' ? '国区' : data.country
  return { ...layout, width, scale, region, footer: 'steam-plugin · ' + region }
}
