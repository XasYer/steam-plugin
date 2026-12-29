import moment from 'moment'
import { api } from '#models'
import { displayLimit } from './layout/grid.js'
import { asset, gameInfo, plain, releaseDate, screenshots } from './store.js'

export const categories = [
  { title: '热销', key: 'top_sellers', kind: 'hot' },
  { title: '优惠', key: 'specials', kind: 'sale' },
  { title: '即将推出', key: 'coming_soon', kind: 'soon' },
  { title: '新品', key: 'new_releases', kind: 'fresh' }
]

// 总览优先展示热销区没展示过的优惠，两组各按折扣降序。单独查优惠时只按折扣排序。
function sortSales (rows, visibleHot = []) {
  const hotIds = new Set(visibleHot.map(item => item.id))
  return [...rows].sort((a, b) =>
    Number(hotIds.has(a.id)) - Number(hotIds.has(b.id)) ||
    (b.discount_percent || 0) - (a.discount_percent || 0))
}

// 保留列表中每个商品自己的报价。补充详情可能对应不同版本的购买选项。
function purchase (row, option) {
  const current = row.final_price ?? row.original_price
  if (current == null || (!Number(current) && !row.discounted)) return option
  const symbol = { CNY: '¥', USD: '$', EUR: '€', HKD: 'HK$', JPY: '¥' }[row.currency]
  const formatted = option?.formatted_final_price || (row.currency && (symbol || row.currency + ' ') + '0')
  return {
    ...option,
    final_price_in_cents: current,
    original_price_in_cents: row.original_price ?? current,
    formatted_final_price: formatted,
    discount_pct: row.discount_percent || 0
  }
}

function releaseInfo (release) {
  const date = moment.unix(release?.steam_release_date).utcOffset(480)
  if (!release?.steam_release_date || release.custom_release_date_message ||
      (release.coming_soon_display && release.coming_soon_display !== 'date_full')) {
    return { releaseText: releaseDate(release, date) || '日期待定' }
  }
  return { releaseTime: date.valueOf(), releaseText: date.format('MM.DD HH:mm') }
}

function entry (row, kind, details, names, country, spotlight) {
  const info = details[row.id] || {}
  const item = {
    ...info, id: row.id,
    is_coming_soon: kind === 'soon',
    best_purchase_option: purchase(row, info.best_purchase_option),
    is_free: row.final_price > 0 ? false : info.is_free
  }
  const fallback = row.header_image || row.large_capsule_image || row.image
  const game = gameInfo(item, { names, parents: {} }, country, {
    name: row.name || 'AppID ' + row.id, image: fallback
  })
  if (!info.assets?.header && fallback) game.image = fallback
  if (game.kind !== '游戏' && game.kind !== '应用') game.tags.unshift(game.kind)
  const shot = spotlight && kind === 'hot' && screenshots(info, 5).at(-1)
  return {
    ...game, tags: [...new Set(game.tags)],
    hero: spotlight ? shot || asset(info, 'library_hero') : '',
    description: spotlight && kind === 'hot' ? plain(info.basic_info?.short_description) : '',
    end: row.discount_expiration > 0 ? row.discount_expiration * 1000 : 0,
    ...releaseInfo(info.release)
  }
}

export async function featuredStore (command, { hiddenLength, countryCode }) {
  const response = await api.store.featuredcategories()
  const overview = command === '特惠'
  const groups = []
  const limit = displayLimit(hiddenLength)
  for (const category of categories) {
    if (!overview && command !== category.title) continue
    const rows = response?.[category.key]?.items
    if (!Array.isArray(rows) || !rows.length) continue
    const sorted = category.kind === 'sale'
      ? sortSales(rows, groups.find(group => group.kind === 'hot')?.items)
      : rows
    groups.push({ ...category, count: rows.length, items: sorted.slice(0, limit) })
  }
  if (!groups.length) return null

  // 只对补充请求去重，商店总览保留各分区的完整列表和同款商品的不同报价。
  const ids = [...new Set(groups.flatMap(g => g.items.map(row => row.id)))]
  const kind = overview ? 'overview' : groups[0].kind
  const tags = !overview && kind !== 'sale'
  const details = await api.IStoreBrowseService.GetItems(ids, {
    include_assets: true, include_release: true, include_reviews: true,
    ...(tags && { include_tag_count: 4 }),
    ...(kind === 'hot' && { include_basic_info: true, include_screenshots: true })
  }, countryCode).catch(() => ({}))
  const tagids = tags ? [...new Set(Object.values(details).flatMap(i => i.tagids || []))] : []
  const labels = tagids.length ? await api.IStoreService.GetLocalizedNameForTags(tagids).catch(() => []) : []
  const names = new Map(labels.map(t => [t.tagid, t.name]))
  const sections = groups.map(({ items, title, kind, count }) => {
    // 总览只用封面。新品和即将推出要按发售时间排序后才能确定主图。
    const games = items.map((row, index) => entry(row, kind, details, names, countryCode,
      !overview && (index === 0 || kind === 'fresh' || kind === 'soon')))
    if (kind === 'soon') games.sort((a, b) => (a.releaseTime || Infinity) - (b.releaseTime || Infinity))
    if (kind === 'fresh') games.sort((a, b) => (b.releaseTime || 0) - (a.releaseTime || 0))
    return { title, kind, count, games }
  })
  return { kind, title: command, sections, country: countryCode, now: Date.now() }
}
