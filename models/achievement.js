import { Config } from '#components'
import { api, utils } from '#models'
import { libraryOwner } from './playerNames.js'
import { asset } from './store.js'
import { LruCache } from './utils/cache.js'
import { singleFlight } from './utils/pool.js'

const hour = 3600000
const schemas = new LruCache(100, 6 * hour, 16 * 1024 * 1024)
const percentages = new LruCache(100, hour / 2, 4 * 1024 * 1024)
const covers = new LruCache(100, 6 * hour)

// 只共享公开的游戏数据。空响应和请求失败不入缓存，个人解锁和统计值每次重查。
function cached (cache, key, fetch) {
  const hit = cache.get(key)
  if (hit) return hit
  return singleFlight('achievement:' + key, async () => {
    const data = await fetch()
    if (data) cache.set(key, data, Buffer.byteLength(JSON.stringify(data)))
    return data
  }).catch(() => null)
}

export function gameSchema (appid) {
  return cached(schemas, 'schema:' + appid, async () => {
    const game = await api.ISteamUserStats.GetSchemaForGame(appid)
    return game?.availableGameStats ? game : null
  })
}

function globalRates (appid) {
  return cached(percentages, 'global:' + appid, async () => {
    const rows = await api.ISteamUserStats.GetGlobalAchievementPercentagesForApp(appid)
    return rows?.length ? rows : null
  })
}

function gameCover (appid) {
  return cached(covers, 'cover:' + Config.other.countryCode + ':' + appid, async () => {
    const items = await api.IStoreBrowseService.GetItems([Number(appid)], { include_assets: true })
    const item = items[appid]
    if (!item) return
    return { title: item.name, hero: asset(item, 'library_hero'), header: asset(item, 'header') }
  })
}

export function unlockedNames (rows) {
  return new Set(rows.filter(row => Number(row.achieved) === 1).map(row => row.name))
}

// 部分游戏没有灰色图标，Steam 仍会返回以 AppID 目录结尾的地址。
export function achievementIcon (item, locked) {
  if (locked && item.icongray && !item.icongray.endsWith('/')) return item.icongray
  return item.icon && !item.icon.endsWith('/') ? item.icon : ''
}

function achievementRows (definitions, user, global) {
  const rates = new Map()
  for (const { name, percent } of global || []) {
    const n = Number(percent)
    if (percent != null && percent !== '' && n >= 0 && n <= 100) rates.set(name, n)
  }
  const unlocked = user && unlockedNames(Array.isArray(user.achievements) ? user.achievements : [])
  return definitions.map(a => {
    const locked = !!unlocked && !unlocked.has(a.name)
    return {
      name: a.displayName || a.name, note: a.hidden ? '隐藏成就' : a.description,
      image: achievementIcon(a, locked), locked, rate: rates.get(a.name)
    }
  })
}

// 同名的渔夫任务分别记录四个成就的进度。仅使用能确认含义与目标的字段，不推测其他游戏的单位或阈值。
const terraria = new Map([
  ['BUCKETS_OF_BOLTS', '击败机械首领'], ['GELATIN_WORLD_TOUR', '击败史莱姆种类'],
  ['BULLDOZER', '破坏方块'], ['FREQUENT_FLYER', '护士治疗花费'],
  ['MARATHON_MEDALIST', '移动距离'], ['SLAYER_OF_WORLDS', '击败首领种类'],
  ['GOOD_LITTLE_SLAVE', 10], ['TROUT_MONKEY', 25], ['FAST_AND_FISHIOUS', 50], ['SUPREME_HELPER_MINION', 200]
])

function statRows (appid, schema, stats) {
  const labels = new Map(schema.stats?.map(s => [s.name, s.displayName]))
  const icons = new Map(schema.achievements?.map(a => [a.name, achievementIcon(a, false)]))
  return stats.filter(s => s.name && s.value != null && Number.isFinite(Number(s.value))).map(s => {
    const key = s.name.replace(/^STAT_/, '')
    const field = Number(appid) === 105600 && s.name.startsWith('STAT_') && terraria.get(key)
    const goal = typeof field === 'number' ? field : 0
    const label = labels.get(s.name)?.trim()
    const readable = label && !label.startsWith('txt.') ? label : s.name
    const name = goal ? `完成 ${goal} 个任务` : field || readable
    const note = field ? readable : readable !== s.name ? s.name : ''
    return { name, note, image: icons.get(key), value: Number(s.value), goal }
  })
}

export async function achievementReport (kind, e, options) {
  const { appid, steamId } = options
  const stats = kind === 'stats'
  const personal = kind !== 'global'
  const [game, cover, global, user, owner] = await Promise.all([
    gameSchema(appid), gameCover(appid), !stats && globalRates(appid),
    personal && api.ISteamUserStats.GetUserStatsForGame(appid, steamId).catch(() => null),
    personal && libraryOwner(e, options)
  ])
  const title = cover?.title || game?.gameName || 'AppID ' + appid
  const schema = game?.availableGameStats
  let rows
  if (stats) {
    if (!user) return `未能获取该玩家在 ${title} 的统计数据，请检查游戏隐私设置或稍后再试`
    rows = statRows(appid, schema || {}, Array.isArray(user.stats) ? user.stats : [])
    if (!rows.length) return `暂无该玩家在 ${title} 的统计数据`
  } else {
    if (!schema) return `未能获取 ${title} 的游戏数据，请稍后再试`
    if (!schema.achievements?.length) return `${title} 没有可展示的成就`
    if (personal && !Array.isArray(user?.achievements) && !user?.steamID && !Array.isArray(user?.stats)) {
      return `未能获取该玩家在 ${title} 的成就，请检查游戏隐私设置或稍后再试`
    }
    rows = achievementRows(schema.achievements, user, global)
    if (!personal && !rows.some(row => row.rate != null)) return `暂无 ${title} 的全球成就统计`
  }
  return {
    kind, appid, title, username: owner?.name, steamName: owner?.steamName, rows,
    hero: cover?.hero || cover?.header || utils.steam.getHeaderImgUrlByAppid(appid, 'apps', 'library_hero.jpg'),
    fallback: cover?.header || utils.steam.getHeaderImgUrlByAppid(appid)
  }
}
