import { Config } from '#components'
import { api, utils } from '#models'
import { libraryOwner } from './playerNames.js'
import { asset } from './store.js'
import { LruCache } from './utils/cache.js'
import { singleFlight } from './utils/pool.js'

const hour = 3600000
const schemas = new LruCache(100, 6 * hour, 16 * 1024 * 1024)
// 新版成就定义自带全球解锁率，沿用半小时有效期。
const definitions = new LruCache(100, hour / 2, 16 * 1024 * 1024)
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
    rates.set(name, percentage(percent))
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

function playerSchema (appid) {
  return cached(definitions, 'definitions:' + appid, async () => {
    const schema = await api.IPlayerService.GetGameAchievements(appid, true)
    if (!Array.isArray(schema?.achievements) || !schema.achievements.length) return
    if (schema.achievements.some(item => item.internal_key == null)) return
    return schema
  })
}

function iconUrl (appid, file) {
  if (!file || /^https?:\/\//i.test(file)) return file
  return `https://steamcdn-a.akamaihd.net/steamcommunity/public/images/apps/${appid}/${file}`
}

function percentage (value) {
  const n = Number(value)
  if (value != null && value !== '' && n >= 0 && n <= 100) return n
}

async function playerRows (appid, steamId) {
  const [initial, user] = await Promise.all([
    playerSchema(appid),
    steamId && api.IPlayerService.GetUserAchievements(steamId, appid)
  ])
  let schema = initial
  if (!schema) return
  if (steamId) {
    // 私密、未知与确实未解锁分开处理。新旧定义不能按数组位置拼在一起。
    if (!user || (!Array.isArray(user.achievements) && !user.schema_hash)) return
    if (user.schema_hash != null && schema.schema_hash !== user.schema_hash) {
      definitions.delete('definitions:' + appid)
      schema = await playerSchema(appid)
      if (!schema || schema.schema_hash !== user.schema_hash) return
    }
  }
  const progress = new Map((user?.achievements || []).map(row => [row.internal_key, row]))
  const groups = new Map(schema.groups?.map(group => [group.groupid, group]))
  const visible = schema.achievements.filter(item => {
    const group = groups.get(item.groupid)
    return !item.archived && !group?.archived && !group?.developeronly && group?.ispublic !== false
  })
  let extra
  if (visible.some(a => percentage(a.player_percent_unlocked) == null)) {
    const rates = await cached(percentages, 'rates:' + appid + ':' + schema.schema_hash, async () => {
      const rows = await api.IPlayerService.GetGlobalAchievementPercentages(appid)
      return rows.length ? rows : null
    })
    extra = new Map(rates?.map(row => [row.internal_key, percentage(row.player_percent_unlocked)]))
  }
  const rows = visible.map(item => {
    const record = progress.get(item.internal_key)
    const locked = !!steamId && !record?.unlocked
    const icon = locked && item.icon_gray ? item.icon_gray : item.icon
    return {
      name: item.localized_name || item.internal_name,
      note: item.hidden ? '隐藏成就' : item.localized_desc,
      image: iconUrl(appid, icon), locked,
      unlockTime: !locked && record?.unlock_time > 0 ? record.unlock_time : undefined,
      rate: percentage(item.player_percent_unlocked) ?? extra?.get(item.internal_key)
    }
  })
  if (rows.length && (steamId || rows.some(row => row.rate != null))) return rows
}

async function legacyData (appid, steamId, stats) {
  const [game, global, user] = await Promise.all([
    gameSchema(appid), !stats && globalRates(appid),
    steamId && api.ISteamUserStats.GetUserStatsForGame(appid, steamId).catch(() => null)
  ])
  return { game, global, user }
}

async function reportData (appid, steamId, stats) {
  if (!stats) {
    const rows = await playerRows(appid, steamId).catch(() => null)
    if (rows) return { rows }
  }
  return legacyData(appid, steamId, stats)
}

export async function achievementReport (kind, e, options) {
  const { appid, steamId } = options
  const stats = kind === 'stats'
  const personal = kind !== 'global'
  const [data, cover, owner] = await Promise.all([
    reportData(appid, personal ? steamId : undefined, stats), gameCover(appid),
    personal && libraryOwner(e, options)
  ])
  const { game, user, global } = data
  const title = cover?.title || game?.gameName || 'AppID ' + appid
  const schema = game?.availableGameStats
  let rows = data.rows
  if (stats) {
    if (!user) return `未能获取该玩家在 ${title} 的统计数据，请检查游戏隐私设置或稍后再试`
    rows = statRows(appid, schema || {}, Array.isArray(user.stats) ? user.stats : [])
    if (!rows.length) return `暂无该玩家在 ${title} 的统计数据`
  } else if (!rows) {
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
