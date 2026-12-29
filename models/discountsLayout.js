import moment from 'moment'
import _ from 'lodash'
import { gridColumns, gridRows } from './gridColumns.js'
import { wrap } from './storeLayout.js'

const width = 1040
const pad = 34
const inner = width - pad * 2
const gap = 14
const white = '#f8fbff'
const mint = '#9eebd9'
const green = '#bcf48c'
const dim = '#c3d2df'
const themes = {
  overview: ['STORE HIGHLIGHTS', '#a4dcff', '#203c58', '#101f32'],
  sale: ['STORE SPECIALS', mint, '#183c47', '#102334'],
  hot: ['TOP SELLERS', '#ffb785', '#422c30', '#1b1c29'],
  fresh: ['NEW RELEASES', '#c5b2ff', '#332c55', '#17192c'],
  soon: ['COMING SOON', '#9df1ce', '#17433f', '#0f232e']
}
const date = time => moment(time).utcOffset(480)
const stamp = time => date(time).format('MM.DD HH:mm')
const appid = game => 'AppID ' + game.appid
const count = section => section.games.length === section.count ? section.count + ' 款' : `展示 ${section.games.length} / ${section.count} 款`

function countdown (delta) {
  if (!(delta > 0)) return ''
  const minutes = Math.ceil(delta / 60000)
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor(minutes / 60) % 24
  return [days && days + ' 天', hours && hours + ' 小时', !days && minutes % 60 && minutes % 60 + ' 分钟'].filter(Boolean).join(' ')
}

// 文本和价格使用卡片内的相对坐标，两端共用换行、对齐与留白。
function label (card, value, x, y, w, size, color = white, options = {}) {
  if (!value || w <= 0) return
  if (options.icon) {
    card.icons.push({ name: options.icon, x, y, size, color })
    x += size + 6
    w -= size + 6
  }
  card.labels.push({ value, x, y, w, size, color, ...options })
}

function lines (card, parts, x, y, width, size, step, bold = true) {
  parts.forEach((s, i) => label(card, s, x, y + step * i, width, size, bold ? white : dim, { bold }))
}

function chips (card, game, x, y, room) {
  for (const value of game.tags.slice(0, 4)) {
    const w = Math.min(room, value.length * 15 + 21)
    if (w < 47) break
    label(card, value, x, y, w, 15, white, { fill: '#ffffff1c', align: 'center' })
    x += w + 7
    room -= w + 7
  }
}

function cost (card, price, left, end, y, size, original = false) {
  const { current, discount } = price
  const sale = discount ? Math.ceil(size * 2.8) : 0
  const space = Math.ceil(size * 0.38)
  if (discount) {
    const start = original ? left : Math.max(left, end - sale - space - Math.ceil(current.length * size * 0.63))
    label(card, discount, start, y, sale, Math.round(size * 0.73), '#152e1a', {
      fill: green, align: 'center', bold: true
    })
    left = start + sale + space
  }
  if (original && price.original) {
    const old = Math.min((end - left) * 0.39, price.original.length * size * 0.46)
    label(card, price.original, left, y, old, Math.round(size * 0.67), dim, { strike: true })
    left += old + space
  }
  label(card, current, left, y, end - left, size, white, { align: 'right', bold: true })
}

function panel (game, role, x, y, w, h, featured = false) {
  const hero = featured && game.hero
  return {
    role, x, y, w, h, appid: game.appid, image: hero || game.image,
    fallback: hero ? game.image : game.fallback, labels: [], icons: [],
    art: { x: 0, y: 0, w, h }
  }
}

function ring (card, rate, x, y, size) {
  card.ring = { x, y, size, rate, color: rate >= 80 ? mint : '#ffcd88' }
}

function hero (game, role, y, intro) {
  const hot = role === 'hot'
  const soon = role === 'soon'
  const card = panel(game, role, pad, y, inner, hot ? 366 : soon ? 300 : 326, true)
  const { w, h } = card
  card.art.x = hot ? 298 : soon ? 0 : 103
  if (hot) card.art.w -= card.art.x
  const text = wrap(game.name, 10, 2)
  const font = text.length === 1 ? 49 : 34
  label(card, intro, 35, 44, 440, 17, hot || soon ? themes[role][1] : green, {
    bold: true, icon: soon ? 'clock' : hot ? 'playing' : 'tag'
  })
  lines(card, text, 35, text.length === 1 ? 108 : 88, 415, font, 41)
  if (hot) {
    chips(card, game, 35, 166, 378)
    lines(card, wrap(game.description, 22, 3), 35, 207, 376, 17, 25, false)
    if (game.review) {
      ring(card, game.review.rate, 36, h - 83, 55)
      label(card, game.review.label, 105, h - 68, 230, 18, white, { bold: true })
      label(card, game.review.count, 105, h - 42, 230, 15, dim)
    }
    card.priceBox = true
    cost(card, game.price, w - 316, w - 42, h - 53, 29, true)
  } else if (soon) {
    label(card, game.releaseText + '   ·   ' + appid(game), 35, 174, 380, 18)
    chips(card, game, 35, 230, 350)
    if (game.preorder) label(card, game.preorder, 35, 269, 350, 16, green)
  } else {
    const r = game.review
    label(card, r ? r.label + ' · ' + r.rate + '% 好评' : game.kind, 35, 169, 320, 17, mint, { icon: r && 'like' })
    label(card, game.price.saving, 35, h - 37, 330, 19, green, { bold: true })
    cost(card, game.price, 35, 389, 239, 37, true)
  }
  return card
}

function spread (game, x, y, w) {
  const card = panel(game, 'spread', x, y, w, 346, true)
  card.art.h = 290
  const release = game.today ? '今日 ' + game.releaseText + ' 上架' : game.releaseText
  label(card, release, 21, 37, 168, 16, white, { fill: '#101526d9', align: 'center', bold: true })
  const title = wrap(game.name, 15, 2)
  lines(card, title, 21, 239 - (title.length - 1) * 35, w - 42, 31, 35)
  label(card, appid(game), 21, 270, 300, 14, dim)
  chips(card, game, 21, 308, w - 216)
  cost(card, game.price, w - 189, w - 21, 308, 25)
  return card
}

// 总览的封面卡和末行横卡共用字段，只改变位置。
function overviewDetails (card, game, kind, x, end, y, stacked = false) {
  const room = end - x
  if (kind === 'soon') {
    const split = game.preorder ? Math.min(room * 0.55, 155) : room
    label(card, game.releaseText, x, y, split, 16, mint, { bold: true, icon: 'clock' })
    label(card, game.preorder, x + split, y, room - split, 15, dim, { align: 'right' })
    return
  }
  const fresh = kind === 'fresh'
  const review = game.review
  const meta = fresh ? game.releaseText : kind === 'sale' ? review?.label || '暂无评测' : review && review.rate + '%'
  const metaWidth = kind === 'hot' ? 70 : fresh && !game.today ? 112 : 93
  const left = stacked || !meta ? 0 : Math.min(room * 0.4, metaWidth)
  label(card, meta, x, stacked ? y - 28 : y, stacked ? room : left - 4, stacked ? 13 : 15, fresh ? dim : mint, {
    icon: fresh ? 'clock' : review && 'like'
  })
  cost(card, game.price, x + left, end, y, stacked ? 16 : room < 240 ? 20 : 22)
}

function overviewTail (layout, row, kind, y, sameEnd) {
  const single = row.length === 1
  const w = (inner + gap) / row.length - gap
  const imageWidth = single ? 228 : 179
  const imageHeight = Math.round(imageWidth * 215 / 460)
  const left = imageWidth + (single ? 34 : 27)
  const end = w - (single ? 26 : 16)
  const font = single ? 25 : 20
  const extra = kind === 'sale' && !sameEnd && row.some(g => g.end) ? 22 : 0
  const h = (single ? 133 : 120) + extra
  row.forEach((game, i) => {
    const card = panel(game, 'horizontal', pad + i * (w + gap), y, w, h)
    card.art = { x: 13, y: (h - imageHeight) / 2, w: imageWidth, h: imageHeight }
    const title = wrap(game.name, (end - left) / font, 2)
    const top = (single ? 44 : 35) - (title.length - 1) * 12
    lines(card, title, left, top, end - left, font, font + 4)
    if (extra && game.end) label(card, stamp(game.end) + ' 结束', left, h - 61, end - left, 14, green)
    overviewDetails(card, game, kind, left, end, h - (single ? 37 : 32))
    layout.cards.push(card)
  })
  return y + h + gap
}

// 总览按分区分行，独立查询继续沿用自适应列数和末两行均分。
function wall (layout, games, kind, y, sameEnd) {
  const overview = layout.kind === 'overview'
  const sale = !overview && kind === 'sale'
  const hot = !overview && kind === 'hot'
  const rows = overview ? _.chunk(games, kind === 'fresh' ? 5 : 4) : gridRows(games, gridColumns(games.length))
  for (const row of rows) {
    if (overview && row.length <= 2) {
      y = overviewTail(layout, row, kind, y, sameEnd)
      continue
    }
    const w = (inner + gap) / row.length - gap
    const small = w < 220
    const inset = small ? 9 : 14
    const room = w - inset * 2
    const art = Math.min(190, Math.round(w * 215 / 460))
    const font = small ? 15 : w < 260 ? 18 : 20
    const step = font + 5
    const names = row.map(g => wrap(g.name, room / font, 2))
    const titleHeight = Math.max(...names.map(n => n.length)) * step
    const extra = !sameEnd && kind === 'sale' && row.some(g => g.end) ? 22 : 0
    const separate = sale || (hot && !small)
    const stacked = small && !sale
    const h = art + titleHeight + (overview ? 57 : 82) + extra + (hot ? 25 : 0) + (separate ? 18 : 0) + (stacked ? 24 : 0)
    row.forEach((game, i) => {
      const card = panel(game, 'tile', pad + (w + gap) * i, y, w, h)
      card.art.h = art
      const start = art + (hot ? 46 : 20)
      const bottom = h - (separate ? 30 : 25)
      const end = w - inset
      lines(card, names[i], inset, start, room, font, step)
      if (extra && game.end) label(card, stamp(game.end) + ' 结束', inset, start + titleHeight, room, 14, green)
      if (overview) {
        overviewDetails(card, game, kind, inset, end, bottom, stacked)
        layout.cards.push(card)
        return
      }
      if (hot) {
        if (game.review) ring(card, game.review.rate, end - 50, art - 33, 50)
        label(card, appid(game), inset, art + 12, room - 51, 13, dim)
      }
      const review = game.review
      const reviewLabel = review?.label || '暂无评测'
      const yMeta = bottom - (separate ? 47 : 33) - (stacked ? 24 : 0)
      if (sale) {
        label(card, reviewLabel, inset, yMeta, room * 0.45, small ? 13 : 15, mint, { icon: !small && review && 'like' })
        label(card, appid(game), inset + room * 0.45, yMeta, room * 0.55, small ? 12 : 14, dim, { align: 'right' })
      } else {
        const genre = game.tags.slice(0, 2).join(' · ') || (hot ? game.kind : appid(game))
        label(card, genre, inset, yMeta, room, small ? 13 : 15, dim)
      }
      if (separate) card.rule = bottom - 26
      const size = small ? 16 : w < 260 ? 20 : sale ? 25 : 22
      const meta = kind === 'fresh' ? game.releaseText : reviewLabel
      const left = sale || !meta || stacked ? 0 : Math.min(room * 0.41, kind === 'fresh' && !game.today ? 103 : 80)
      if (!sale && meta) {
        const color = kind === 'fresh' ? dim : mint
        if (stacked) label(card, meta, inset, bottom - 28, room, 13, color, { icon: kind === 'fresh' ? 'clock' : 'like' })
        else label(card, meta, inset, bottom, left - 4, 15, color, {
          icon: kind === 'fresh' ? 'clock' : review && 'like'
        })
      }
      cost(card, game.price, inset + left, end, bottom, size, sale)
      layout.cards.push(card)
    })
    y += h + gap
  }
  return y
}

function timeline (layout, games, y, now) {
  const groups = new Map()
  for (const game of games) {
    const key = game.releaseText
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(game)
  }
  for (const [time, items] of groups) {
    const wide = items.length === 1
    const cols = wide ? 1 : 2
    const w = (inner - 151 + gap) / cols - gap
    const img = wide ? 198 : 130
    const left = img + (wide ? 35 : 25)
    const room = w - left - 13
    const eta = countdown(items[0].releaseTime - now)
    layout.slots.push({ time, y, note: eta ? eta + '后' : items.length + ' 款' })
    for (const row of gridRows(items, cols)) {
      const font = wide ? 22 : 16
      const titles = row.map(g => wrap(g.name, room / font, 4))
      const step = font + 5
      const h = Math.max(wide ? 126 : 102, Math.max(...titles.map(parts => parts.length)) * step + 65)
      row.forEach((game, i) => {
        const card = panel(game, 'horizontal', pad + 151 + i * (w + gap), y, w, h)
        const imageHeight = Math.round(img * 215 / 460)
        card.art = { x: 12, y: (h - imageHeight) / 2, w: img, h: imageHeight }
        const top = (h - titles[i].length * step - 33) / 2 + step / 2
        lines(card, titles[i], left, top, room, font, step)
        const tags = game.tags.slice(0, 2).join(' · ')
        const meta = [tags, game.preorder, appid(game)].filter(Boolean).join('   ')
        label(card, meta, left, top + titles[i].length * step + 7, room, wide ? 16 : 13, dim)
        layout.cards.push(card)
      })
      y += h + gap
    }
    y += 5
  }
  return y
}

// 总览直接展示各分区的全部可见卡片，独立查询才从列表中取出主图。
export function discountsLayout ({ kind, title, sections, country, now }, renderScale) {
  const [subtitle, accent, surface, background] = themes[kind]
  const overview = kind === 'overview'
  const region = country === 'CN' ? '国区' : country
  const total = sections.reduce((n, s) => n + s.count, 0)
  const shown = sections.reduce((n, s) => n + s.games.length, 0)
  const layout = {
    width, title: 'Steam ' + title, subtitle, kind, accent, surface, background,
    summary: region + ' · ' + (overview ? sections.length + ' 个分区 · ' + shown + ' 项' : count(sections[0])),
    detail: date(now).format('MM 月 DD 日 HH:mm 更新'),
    footer: region + '  ·  ' + date(now).format('YYYY.MM.DD HH:mm') + ' 更新  ·  北京时间',
    headings: [], slots: [], cards: []
  }
  if (overview && shown < total) layout.detail = `展示 ${shown} / ${total} 项`
  let y = 114
  function heading (label, detail, theme) {
    layout.headings.push({ label, detail, accent: themes[theme][1], y: y + 25 })
    y += 57
  }
  for (const section of sections) {
    const { kind: type } = section
    const games = section.games.map(game => {
      const today = !!game.releaseTime && date(game.releaseTime).isSame(date(now), 'day')
      const releaseText = today ? date(game.releaseTime).format('HH:mm') : game.releaseText
      const preorder = type === 'soon' && !['即将推出', '暂无报价'].includes(game.price.current)
        ? (game.price.current === '免费' ? '免费' : '预购 ' + game.price.current) : ''
      return { ...game, today, releaseText, preorder }
    })
    const [first] = games
    const sameEnd = type === 'sale' && first.end && games.every(g => g.end === first.end)
    if (overview) {
      const deadline = sameEnd ? stamp(first.end) + ' 结束  ·  ' : ''
      heading(section.title, deadline + count(section), type)
      y = wall(layout, games, type, y, sameEnd)
      continue
    }
    if (kind === 'fresh') {
      const leads = games.splice(0, 2)
      const w = (inner + gap) / leads.length - gap
      leads.forEach((g, i) => layout.cards.push(spread(g, pad + i * (w + gap), y, w)))
      y += 346 + gap
      layout.detail = `${section.games.filter(g => g.price.discount).length} 款正在打折`
    } else {
      let intro = '商店热销   ·   ' + appid(first)
      if (kind === 'sale') {
        const lead = first.price.discount ? '本期折扣最高' : '商店优惠'
        const end = first.end ? stamp(first.end) + ' 结束' : ''
        intro = [lead, sameEnd ? appid(first) : end].filter(Boolean).join('   ·   ')
        if (sameEnd) {
          const eta = countdown(first.end - now)
          layout.detail = end + (eta ? '  ·  还剩 ' + eta : '')
        }
      } else if (kind === 'soon') {
        const eta = countdown(first.releaseTime - now)
        intro = eta ? '距离发售还有 ' + eta : '即将推出'
      }
      const card = hero(games.shift(), kind, y, intro)
      layout.cards.push(card)
      y += card.h + gap
    }
    if (!games.length) continue
    const caption = {
      sale: ['更多优惠', '折扣从高到低'], hot: ['更多热销', '圆环表示玩家好评率'],
      fresh: ['更多新品', '按上架时间排列'], soon: ['发售时间表', '北京时间']
    }
    heading(...caption[type], type)
    y = kind === 'soon' ? timeline(layout, games, y, now) : wall(layout, games, type, y, sameEnd)
  }
  layout.height = y + 68
  layout.scale = Math.min(2, Math.max(0.5, Number(renderScale) / 100 || 1), 15500 / layout.height,
    Math.sqrt(16000000 / (width * layout.height)))
  return layout
}
