import moment from 'moment'
import { Config } from '#components'
import { api, utils } from '#models'
import { redis, logger } from '#lib'
import { singleFlight } from './utils/pool.js'
import { displayLimit } from './gridColumns.js'

// 按地区和统计周期缓存原榜。各年度子榜共享一次查询，展示上限与价格不写入年榜缓存。
function cached (name, seconds, fetch) {
  const key = `steam-plugin:charts:${Config.other.countryCode}:${name}`
  return singleFlight(key, async () => {
    try {
      const raw = await redis.get(key)
      if (raw) return JSON.parse(raw)
    } catch (error) {
      logger.warn('读取排行榜缓存失败', error)
    }
    const result = await fetch()
    // 尚未公布的月份或年份仅短暂缓存，网络异常直接交给指令层处理。
    const ttl = result ? seconds : 300
    try {
      await redis.set(key, JSON.stringify(result), { EX: ttl })
    } catch (error) {
      logger.warn('写入排行榜缓存失败', error)
    }
    return result
  })
}

function game (appid, item, metadata) {
  const info = item || {}
  const assets = info.assets?.header ? info.assets : metadata?.assets
  const image = file => utils.steam.getHeaderImgUrlByAppid(appid, 'apps', file)
  const offer = info.best_purchase_option
  const current = info.is_free ? '免费' : offer?.formatted_final_price || '—'
  const discounted = !info.is_free && current !== '—' && offer?.discount_pct > 0 &&
    !offer.hide_discount_pct_for_compliance && !offer.price_cannot_be_displayed_as_discount
  return {
    appid, name: info.name?.trim() || metadata?.name?.trim() || 'AppID ' + appid,
    image: image(assets?.header), fallback: image(), hero: assets?.library_hero ? image(assets.library_hero) : '',
    current, discount: discounted ? '−' + offer.discount_pct + '%' : '',
    original: discounted ? offer.formatted_original_price || '' : ''
  }
}

// 缺少本区商品时只补名称和美术资源，不混用其他地区的价格。
async function missingAssets (ids) {
  const region = Config.other.countryCode === 'US' ? 'CN' : 'US'
  if (!ids.length) return {}
  return api.IStoreBrowseService.GetItems([...new Set(ids)], { include_assets: true }, region).catch(() => ({}))
}

async function ranked (kind, title, stamp, rows) {
  if (!rows.length) return 'Steam 暂无该时段的排行数据'
  const visible = rows.slice(0, displayLimit(Config.other.hiddenLength))
  const assets = await missingAssets(visible.slice(0, 21).filter(r => !r.item?.assets?.header).map(r => r.appid))
  const games = visible.map(({ appid, item, ...stats }) => ({
    ...game(appid, item, assets[appid]), ...stats
  }))
  return { kind, title, stamp, count: rows.length, groups: [{ games }] }
}

function change (previous, rank) {
  return previous >= 1 && previous <= 100 ? previous - rank : null
}

export async function playedChart (daily) {
  const charts = api.ISteamChartsService
  const data = await cached(daily ? 'daily' : 'live', daily ? 1800 : 60, () =>
    daily ? charts.GetMostPlayedGames() : charts.GetGamesByConcurrentPlayers())
  const timestamp = daily ? data.rollup_date : data.last_update
  const stamp = !timestamp ? '' : daily
    ? moment.unix(timestamp).utc().format('YYYY.MM.DD 汇总')
    : moment.unix(timestamp).format('YYYY.MM.DD HH:mm 更新')
  const rows = (data.ranks || []).map(row => ({
    appid: row.appid, item: row.item, rank: row.rank,
    peak: row.peak_in_game, online: row.concurrent_in_game, change: change(row.last_week_rank, row.rank)
  }))
  return ranked(daily ? 'daily' : 'live', daily ? '每日热玩榜' : '实时热玩榜', stamp, rows)
}

export async function salesChart (previous) {
  const [weekly, live] = await Promise.all([
    cached('weekly', 1800, () => api.IStoreTopSellersService.GetWeeklyTopSellers()),
    previous ? null : cached('sales', 300, () => api.IStoreQueryService.Query())
  ])
  const ranks = weekly.ranks || []
  if (!ranks.length || !weekly.start_date) return 'Steam 暂无上周热销数据，请稍后再试'
  const start = moment.unix(weekly.start_date).utc()
  if (previous) {
    const stamp = start.format('YYYY.MM.DD') + ' — ' + start.add(6, 'days').format('MM.DD')
    return ranked('week', '上周热销榜', stamp, ranks.map(row => ({
      appid: row.appid, item: row.item, rank: row.rank, weeks: row.consecutive_weeks,
      change: row.first_top100 ? null : change(row.last_week_rank, row.rank)
    })))
  }
  // 本周还未结算，只展示上周已确认的连续上榜周数。
  const last = new Map(ranks.map(r => [r.appid, r]))
  const stamp = start.add(7, 'days').format('YYYY.MM.DD') + ' — 至今'
  return ranked('sales', '本周热销榜', stamp, live.map((item, i) => {
    const old = last.get(item.appid)
    return { appid: item.appid, item, rank: i + 1, change: change(old?.rank, i + 1), weeks: old?.consecutive_weeks }
  }))
}

// 月榜按月份公平分配上限，年榜优先保留高奖级。详情只查询实际展示的应用。
async function releaseChart (kind, title, stamp, sections) {
  const monthly = kind === 'month'
  const count = sections.reduce((n, group) => n + group.rows.length, 0)
  let left = Math.min(count, displayLimit(Config.other.hiddenLength))
  const groups = sections.map(({ label, rows }, i) => {
    const take = monthly ? Math.ceil(left / (sections.length - i)) : left
    const visible = rows.slice(0, take)
    left -= visible.length
    return { label, count: rows.length, rows: visible }
  }).filter(group => group.rows.length)
  const ids = [...new Set(groups.flatMap(group => group.rows.map(row => row.appid)))]
  const info = await api.IStoreBrowseService.GetItems(ids, { include_assets: true, include_reviews: monthly })
  const extra = await missingAssets(ids.filter(id => !info[id]?.name))
  for (const group of groups) {
    group.games = group.rows.map(({ appid, rtime_release: release }) => {
      const review = info[appid]?.reviews?.summary_filtered
      return {
        ...game(appid, info[appid], extra[appid]),
        date: release ? moment.unix(release).utc().format('MM.DD') : '',
        review: review?.review_score_label || '暂无评测', score: review?.review_score || 0
      }
    })
    delete group.rows
  }
  return { kind, title, stamp, count, groups }
}

function getMonth (date) {
  const label = date.format('YYYY.MM')
  return cached('month:' + label, 86400, async () => {
    const rows = await api.ISteamChartsService.GetMonthTopAppReleases(date.unix())
    return rows.length ? { label, rows } : null
  })
}

export async function monthlyChart (year, month) {
  const now = moment.utc().startOf('month')
  if (year) {
    const date = moment.utc([+year, +month - 1, 1])
    if (!date.isValid() || date.isAfter(now) || date.year() < 1970) return '请输入有效月份，例如 #steam热门新品排行 2026-11'
    const page = await getMonth(date)
    if (!page) return `Steam 暂无 ${date.format('YYYY 年 M 月')}的新品榜`
    return releaseChart('month', '热门新品榜', '月内按分档展示', [page])
  }
  // 当月通常尚未结算。先并行取前三个月，再向前补齐，限制空响应时的请求次数。
  const pages = (await Promise.all([0, 1, 2].map(i => getMonth(now.clone().subtract(i, 'months'))))).filter(Boolean)
  for (let i = 3; pages.length < 3 && i < 12; i++) {
    const page = await getMonth(now.clone().subtract(i, 'months'))
    if (page) pages.push(page)
  }
  if (!pages.length) return 'Steam 暂无近期新品榜'
  return releaseChart('month', '热门新品榜', '月内按分档展示', pages)
}

// top_app_list 的 type 表示榜单类别。新品和 DLC 由独立字段提供。
const categories = { 畅销: 1, 热玩: 2, 'Steam Deck': 3, 控制器: 4, VR: 5, 试用版: 6 }
const aliases = { 热销: '畅销', DECK: 'Steam Deck', STEAMDECK: 'Steam Deck', 试玩版: '试用版' }
const tiers = [[4, '铂金级'], [1, '黄金级'], [2, '白银级'], [3, '青铜级']]

async function getYear (year, category) {
  const data = await cached('year:' + year, 21600, async () => {
    const result = await api.ISteamChartsService.GetYearTopAppReleases(Date.UTC(year, 0, 1) / 1000)
    const lists = [result.top_app_list, result.top_combined_app_and_dlc_releases, result.top_dlc_releases]
    return lists.some(list => list?.length) ? result : null
  })
  if (category === '新品') return data?.top_combined_app_and_dlc_releases
  if (category === 'DLC') return data?.top_dlc_releases
  return data?.top_app_list?.filter(row => row.type === categories[category])
}

export async function annualChart (name = '热玩', requested) {
  const key = name.replace(/\s/g, '').toUpperCase()
  const category = aliases[key] || key
  if (category === '抢先体验') return 'Steam 年度接口暂未提供抢先体验榜，可查询年度新品榜'
  const current = moment.utc().year()
  let year = requested ? +requested : current
  if (year < 1970 || year > current) return '请输入有效年份，例如 #steam年度畅销排行 2025'
  let items = await getYear(year, category)
  if (!requested && !items?.length) {
    year--
    items = await getYear(year, category)
  }
  if (!items?.length) return `Steam 暂无 ${year} 年的${category}榜`
  const groups = tiers.map(([rank, label]) => ({
    label, rows: items.filter(row => row.app_release_rank === rank)
  })).filter(group => group.rows.length)
  if (!groups.length) return 'Steam 暂无该年度的分档数据'
  const title = '年度' + category + (['畅销', '热玩'].includes(category) ? '游戏' : '榜')
  return releaseChart('year', title, String(year), groups)
}
