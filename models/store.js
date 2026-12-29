import moment from 'moment'
import _ from 'lodash'
import { api, utils } from '#models'
import { displayLimit } from './layout/grid.js'
import { currency, price } from './storePrice.js'

const common = { include_assets: true, include_reviews: true, include_release: true }
const kinds = { 0: '游戏', 1: '试玩版', 4: 'DLC', 6: '软件', 11: '原声带' }

export function plain (str = '') {
  return _.unescape(str.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim())
}

// 建议列表给出了原始顺序、名称和当前价格。补充信息不可用时仍可直接显示。
function suggestions (html) {
  const found = new Map()
  for (const row of (html || '').split('</a>')) {
    const appid = Number(row.match(/data-ds-appid="(\d+)"/)?.[1])
    if (!appid || found.has(appid)) continue
    const name = plain(row.match(/class="match_name">([\s\S]*?)<\/div>/)?.[1])
    if (!name) continue
    found.set(appid, {
      appid, name,
      price: plain(row.match(/class="match_price">([\s\S]*?)<\/div>/)?.[1]),
      image: row.match(/<img[^>]+src="(https:\/\/[^"]+)"/)?.[1]
    })
  }
  return [...found.values()]
}

export function asset (item, key) {
  const file = item.assets?.[key]
  if (!file) return ''
  const format = item.assets.asset_url_format
  return format
    ? utils.steam.getStaticUrl(format.replace(/\$\{FILENAME\}/, file))
    : utils.steam.getHeaderImgUrlByAppid(item.id, 'apps', file)
}

function header (item) {
  return asset(item, 'header') || utils.steam.getHeaderImgUrlByAppid(item.id)
}

export function screenshots (item, limit = 4) {
  const shots = item.screenshots?.all_ages_screenshots || []
  const files = new Set(shots.map(s => s.filename).filter(Boolean))
  return [...files].slice(0, limit).map(file =>
    utils.steam.getStaticUrl(file.replace(/(?:\.\d+x\d+)?\.jpg(?=\?|$)/i, '.600x338.jpg')))
}

async function extras (items, known, loadParents = true) {
  const ids = new Set()
  const tags = new Set()
  for (const item of items) {
    const parent = item.related_items?.parent_appid
    if (loadParents && item.type === 4 && parent && !known[parent]?.name) ids.add(parent)
    for (const id of item.tagids || []) tags.add(id)
  }
  // 多个 DLC 可共用同一款本体。只查缺失的本体，并与标签翻译并发。
  const [parents, names] = await Promise.all([
    ids.size ? api.IStoreBrowseService.GetItems([...ids], { include_assets: true }).catch(() => ({})) : {},
    tags.size ? api.IStoreService.GetLocalizedNameForTags([...tags]).catch(() => []) : []
  ])
  return { parents: { ...known, ...parents }, names: new Map(names.map(t => [t.tagid, t.name])) }
}

function offer (item, country, fallback) {
  const option = item.best_purchase_option
  const upcoming = item.is_coming_soon || item.release?.is_coming_soon
  const p = price({ option, free: item.is_free, upcoming })
  if (p.status) return { current: !item.is_free && !upcoming && fallback ? fallback : p.status }
  const money = currency([p], country)
  const current = money(p.current)
  if (option.hide_discount_pct_for_compliance || option.price_cannot_be_displayed_as_discount) return { current }
  if (!p.discount) return { current, note: upcoming ? '预购价' : '暂无折扣' }
  const end = option.active_discounts?.find(d => d.discount_end_date)?.discount_end_date
  return {
    current, original: p.saved ? money(p.original) : '',
    discount: '−' + p.discount + '%',
    saving: p.saved ? '立省 ' + money(p.saved) : '',
    note: end ? moment.unix(end).format('MM.DD HH:mm') + ' 结束' : '限时特惠'
  }
}

export function storePack (item, type, id, { countryCode, hiddenLength }) {
  const bundled = type === 'bundle'
  const source = item.included_items?.included_apps || []
  const apps = source.length ? source : (item.included_appids || []).map(id => ({ id }))
  const games = apps.slice(0, displayLimit(hiddenLength)).map(app => {
    const appid = app.appid || app.id
    return {
      name: app.name || '未知游戏', appid,
      image: asset(app, 'header') || utils.steam.getHeaderImgUrlByAppid(appid),
      price: offer(app, countryCode)
    }
  })
  const cover = asset(item, 'header')
  return {
    kind: bundled ? '捆绑包' : '礼包', code: (bundled ? 'BundleID ' : 'SubID ') + id,
    country: countryCode, name: item.name || '未知商品',
    image: cover || games[0]?.image, fallback: games[0]?.image,
    price: offer(item, countryCode), count: apps.length, games
  }
}

// 购物车和探索队列必须使用登录账号的商店地区，查不到时停止后续操作。
export function withStoreCountry (handler) {
  return async (event, options) => {
    const country = await api.IUserAccountService.GetUserCountry(options.accessToken, options.steamId)
    if (!country) return '获取地区代码失败...'
    return handler(event, { ...options, country })
  }
}

// 一次查询可见的套餐和捆绑包，同号商品按类型区分，礼物等重复项只取一次详情。
export async function cartItems (lines, country) {
  const products = new Map()
  const key = line => line.packageid ? 'sub:' + line.packageid : 'bundle:' + line.bundleid
  for (const line of lines) {
    if (line.packageid) products.set(key(line), { packageid: line.packageid })
    else if (line.bundleid) products.set(key(line), { bundleid: line.bundleid })
  }
  const items = products.size
    ? await api.IStoreBrowseService.GetItems([...products.values()], { include_assets: true }, country).catch(() => ({}))
    : {}
  return lines.map(line => {
    const id = line.packageid || line.bundleid
    const item = items[key(line)] || items[id] || {}
    const image = item.assets?.asset_url_format ? asset(item, 'header') : ''
    const fallback = item.appid ? utils.steam.getHeaderImgUrlByAppid(item.appid) : ''
    return {
      name: item.name || '未知项目', image: image || fallback, fallback,
      product: id ? (line.packageid ? 'SubID ' : 'BundleID ') + id : '',
      appid: item.appid, kind: line.packageid ? '游戏或 DLC' : line.bundleid ? '捆绑包' : '其他商品',
      price: line.price_when_added?.formatted_amount, invalid: line.is_valid === false,
      gift: line.flags?.is_gift
    }
  })
}

// 保留 Steam 的队列顺序。按账号地区取价，一次翻译整页标签，商品不可见时仍保留编号。
export async function discoveryGames (appids, country) {
  const info = await api.IStoreBrowseService.GetItems(appids, {
    include_assets: true, include_release: true, include_tag_count: 3
  }, country)
  const items = appids.map(id => info[id] || { id })
  const details = await extras(items, info, false)
  return items.map(item => gameInfo(item, details, country, { name: '未知游戏' }))
}

export function gameInfo (item, { parents, names }, country, fallback = {}) {
  const parentId = item.related_items?.parent_appid
  const parent = parents[parentId]
  const dlc = item.type === 4
  const kind = kinds[item.type] || '应用'
  const summary = item.reviews?.summary_filtered
  const rated = summary?.review_count > 0 && Number.isFinite(summary.percent_positive) &&
    summary.percent_positive >= 0 && summary.percent_positive <= 100
  const name = item.name || fallback.name
  return {
    appid: item.id, name, kind, dlc,
    parent: dlc && parentId ? {
      id: parentId, name: parent?.name || 'AppID ' + parentId,
      image: header(parent || { id: parentId })
    } : null,
    image: header(item), fallback: fallback.image,
    tags: (item.tagids || []).map(id => names.get(id)).filter(Boolean),
    price: offer(item, country, fallback.price),
    review: rated ? {
      rate: summary.percent_positive, label: summary.review_score_label || '好评率',
      count: summary.review_count.toLocaleString('en-US') + ' 篇评测',
      mixed: summary.percent_positive < 70
    } : null
  }
}

async function searchPage (keyword, limit, countryCode) {
  let response
  try {
    response = await api.IStoreQueryService.SearchSuggestions(keyword, limit, countryCode)
  } catch { /* 商店接口不可用时尝试旧版网页搜索 */ }
  const total = response?.metadata?.total_matching_records
  const rows = response?.store_items
  if (Array.isArray(rows)) {
    const unique = new Map()
    for (const row of rows) {
      if (row?.item_type !== 0 || row.success !== 1 || !row.id || !row.name) continue
      if (!unique.has(row.id)) unique.set(row.id, row)
    }
    if (unique.size) {
      const items = [...unique.values()].slice(0, limit)
      return { items, count: Math.max(unique.size, Number(total) || 0) }
    }
  }
  // 无匹配时 Steam 只返回 metadata。仅异常或缺少有效商品时才回退。
  if (total === 0 || (Array.isArray(rows) && !rows.length && !total)) return null
  const results = suggestions(await api.store.search(keyword))
  if (!results.length) return null
  const visible = results.slice(0, limit)
  const info = await api.IStoreBrowseService.GetItems(visible.map(g => g.appid), {
    ...common, include_tag_count: 3
  }, countryCode).catch(() => ({}))
  const items = visible.map(g => ({ id: g.appid, ...info[g.appid] }))
  return { items, count: results.length, fallback: visible }
}

export async function searchStore (keyword, { hiddenLength, countryCode }) {
  const page = await searchPage(keyword, displayLimit(hiddenLength), countryCode)
  if (!page) return null
  const { items, count, fallback } = page
  const info = _.keyBy(items, 'id')
  const extra = await extras(items, info)
  const normalize = name => name.normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase()
  const games = items.map((item, i) => gameInfo(item, extra, countryCode, fallback?.[i]))
  const query = normalize(keyword)
  const match = games.find(g => g.kind === '游戏' && normalize(g.name) === query)
  if (match) {
    const hero = asset(info[match.appid], 'library_hero')
    match.hero = true
    if (hero) {
      match.fallback = match.image
      match.image = hero
    }
  }
  return { keyword, games, count, country: countryCode }
}

function platforms (item) {
  const { windows, mac, steamos_linux: linux } = item.platforms || {}
  const systems = [windows && 'Windows', mac && 'macOS', linux && 'Linux'].filter(Boolean)
  const lang = item.supported_languages?.find(l => l.elanguage === 6)
  const features = [lang?.supported && '界面', lang?.subtitles && '字幕', lang?.full_audio && '配音'].filter(Boolean)
  const chinese = features.length ? '简体中文' + features.join('、')
    : item.supported_languages?.length ? '不支持简体中文' : ''
  return { systems: systems.join(' / '), chinese }
}

// 未发售游戏即使有精确的时间戳，也只能展示商店公开的日期范围。
export function releaseDate (release, date) {
  if (release?.custom_release_date_message) return release.custom_release_date_message
  if (!release?.steam_release_date) return ''
  date ??= moment.unix(release.steam_release_date)
  switch (release.coming_soon_display) {
    case 'date_year': return date.format('YYYY 年')
    case 'date_quarter': return date.format('YYYY 年第 Q 季度')
    case 'date_month': return date.format('YYYY 年 M 月')
    case 'text_comingsoon': return '即将推出'
    case 'text_tba': return '待定'
    default: return date.format('YYYY.MM.DD')
  }
}

export async function storeDetail (appid, country) {
  if (!Number(appid)) return null
  const items = await api.IStoreBrowseService.GetItems(appid, {
    ...common, include_tag_count: 5, include_basic_info: true, include_platforms: true,
    include_supported_languages: true, include_screenshots: true
  }).catch(() => ({}))
  const item = items[appid]
  if (!item?.name) return null
  const game = gameInfo(item, await extras([item], items), country)
  const shots = screenshots(item)
  const hero = asset(item, 'library_hero') || shots.shift()
  const { release, basic_info: basic } = item
  const date = releaseDate(release)
  const studios = list => list?.map(d => d.name).filter(Boolean).join(' / ')
  return {
    country, game, platforms: platforms(item),
    hero: hero || game.image,
    shots: shots.slice(0, 3),
    description: plain(basic?.short_description),
    facts: [
      ['发行日期', date === game.price.current ? '' : date],
      ['开发商', studios(basic?.developers)],
      ['发行商', studios(basic?.publishers)]
    ].filter(([, value]) => value)
  }
}
