import { gridColumns, gridRows } from './gridColumns.js'
import { price, currency } from './storePrice.js'

// 两端按相同的行数预留标题高度。长标题优先缩小一档，再按单词和汉字均衡换行。
function title (name, width, hero) {
  const weight = str => Array.from(str).reduce((n, ch) =>
    n + (/\s/.test(ch) ? 0.3 : /[a-z0-9]/.test(ch) ? 0.58 : /[ -~]/.test(ch) ? 0.75 : 1), 0)
  const units = weight(name)
  const size = hero ? 28 : units * 16 <= width ? 16 : 14
  const limit = width / size
  const lines = []
  let line = ''
  let used = 0
  let rest = units
  for (const word of name.match(/[a-zA-Z0-9]+|./gu) || []) {
    const length = weight(word)
    const target = rest / Math.max(1, Math.ceil(rest / limit))
    if (line && (used + length > limit || used >= target && rest > limit)) {
      lines.push(line.trim())
      rest -= used
      used = 0
      line = ''
    }
    line += word
    used += length
  }
  if (line.trim()) lines.push(line.trim())
  const max = hero ? 2 : 3
  if (lines.length > max) {
    lines.length = max
    lines[max - 1] += '…'
  }
  return { size, lines }
}

export function wishlistLayout ({ games, count, country, steamName, watch }, renderScale) {
  const prices = games.map(price)
  const money = currency(prices, country)
  const priced = prices.filter(p => p.current != null)
  const total = priced.reduce((sum, p) => sum + p.current, 0)
  const saved = priced.reduce((sum, p) => sum + p.saved, 0)
  const sales = priced.filter(p => p.discount > 0).length
  // 同额时保留排序靠前的一款。主图只出现一次，不计入封面墙的选列数量。
  const best = prices.reduce((max, p) => p.saved > (max?.saved || 0) ? p : max, null)
  const cards = games.map(({ name, date, appid, image }, i) => {
    const p = prices[i]
    return {
      name, date, appid, image, hero: p === best,
      current: p.status || money(p.current),
      original: p.saved ? money(p.original) : '',
      discount: p.discount ? '−' + p.discount + '%' : '',
      regular: !p.status && !p.discount
    }
  })
  const tiles = cards.filter(card => !card.hero)
  const columns = gridColumns(tiles.length)
  const width = Math.max(764, 48 + 230 * columns)
  const gap = 14
  const tileWidth = Math.min(420, (width - 48 + gap) / columns - gap)
  const coverHeight = Math.round(tileWidth * 215 / 460)
  let top = 148
  let sectionTop = 0
  if (best) {
    const hero = cards.find(card => card.hero)
    const height = Math.max(218, Math.round(width * 0.22))
    Object.assign(hero, {
      top, left: 24, width: width - 48, height,
      title: title(hero.name, (width - 48) * 0.42, true),
      saving: money(best.saved)
    })
    top += height
    if (tiles.length) {
      sectionTop = top
      top += 54
    }
  }
  for (const row of gridRows(tiles, columns)) {
    for (const card of row) card.title = title(card.name, tileWidth - 24, false)
    const lines = Math.max(...row.map(card => card.title.lines.length))
    const height = coverHeight + 93 + (lines - 1) * 18
    const start = (width - row.length * (tileWidth + gap) + gap) / 2
    for (const [i, card] of row.entries()) {
      Object.assign(card, { top, left: start + i * (tileWidth + gap), width: tileWidth, height })
    }
    top += height + gap
  }
  const height = top - (tiles.length ? gap : 0) + 48
  const scale = Math.min(2, Math.max(0.5, Number(renderScale) / 100 || 1),
    15500 / height, Math.sqrt(16000000 / (width * height)))
  const limited = count > games.length
  const excluded = []
  for (const status of ['免费', '即将推出', '暂无报价']) {
    const n = prices.filter(p => p.status === status).length
    if (n) excluded.push(`${n} 款${status}`)
  }
  const note = excluded.length ? excluded.join('，') + (priced.length ? '，未计入小计' : '')
    : limited ? '仅统计已展示的游戏' : saved ? '原价合计 ' + money(total + saved) : watch ? '当前展示的订阅暂无优惠' : '按加入时间倒序'
  const subtotal = priced.length && (excluded.length || limited) ? `${priced.length} 款小计` : '现价合计'
  const amount = priced.length ? money(total) : games.every(game => game.free) ? '免费' : '暂无报价'
  return {
    width, height, scale, cards, columns, coverHeight, sectionTop, remaining: tiles.length,
    title: watch ? '降价推送列表' : '愿望单',
    section: watch ? '其他订阅' : '其他心愿',
    order: watch ? '折扣力度优先' : '最近加入优先',
    subtitle: steamName ? 'Steam · ' + steamName : country === 'CN' ? 'Steam · 国区' : 'Steam · ' + country,
    countLabel: limited ? `共 ${count} 款，展示 ${games.length} 款` : `${count} 款游戏`,
    subtotal, amount,
    savings: saved ? '可省 ' + money(saved) : '', sales, note
  }
}
