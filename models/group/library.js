import _ from 'lodash'
import moment from 'moment'
import { api, utils } from '#models'
import { Config, Render } from '#components'
import { formatHours, summarizeLibrary, summarizePrices } from './index.js'

export async function buildLibraryReport (e, steamId, uid) {
  const games = await api.IPlayerService.GetOwnedGames(steamId)
  if (!games.length) return `${Config.tips.inventoryEmptyTips}\n（若已购买游戏却无法读取，请在 Steam 隐私设置中公开「游戏详情」，发送 #steam绑定帮助 查看步骤）`

  const stats = summarizeLibrary(games)
  const [items, username, token] = await Promise.all([
    api.IStoreBrowseService.GetItems(games.map(game => game.appid), { include_tag_count: 5 }),
    utils.bot.getUserName(e.self_id, uid, e.group_id).then(name => name || uid),
    String(uid) === String(e.user_id) ? utils.steam.getAccessToken(uid, steamId) : null
  ])
  const valuation = summarizePrices(games.map(game => items[game.appid]))

  const tagWeights = new Map()
  for (const game of stats.top) {
    for (const id of (items[game.appid]?.tagids || []).slice(0, 3)) {
      tagWeights.set(id, (tagWeights.get(id) || 0) + game.playtime_forever)
    }
  }
  const tagIds = [...tagWeights.keys()].sort((a, b) => tagWeights.get(b) - tagWeights.get(a)).slice(0, 5)
  const tagNamesPromise = tagIds.length ? api.IStoreService.GetLocalizedNameForTags(tagIds).catch(() => []) : Promise.resolve([])

  let achievementValue = '暂无数据'
  let achievementSub = '本人扫码可查全库'
  if (token?.accessToken) {
    let total = 0
    let completed = 0
    for (const batch of _.chunk(games.map(game => game.appid), 100)) {
      const progress = await api.IPlayerService.GetAchievementsProgress(token.accessToken, steamId, batch).catch(() => [])
      for (const game of progress) {
        if (game.total > 0) {
          total++
          if (game.all_unlocked || game.unlocked >= game.total) completed++
        }
      }
    }
    achievementValue = `${completed} 款`
    achievementSub = `已查全库 ${total} 款有成就`
  } else {
    const candidates = stats.top.filter(game => game.has_community_visible_stats).slice(0, 30)
    let checked = 0
    let completed = 0
    const lists = await utils.request.mapConcurrent(
      candidates,
      utils.request.getApiConcurrency(),
      game => api.ISteamUserStats.GetPlayerAchievements(game.appid, steamId).catch(() => [])
    )
    for (const list of lists) {
      if (!list.length) continue
      checked++
      if (list.every(item => item.achieved === 1)) completed++
    }
    achievementValue = `${completed} 款`
    achievementSub = `公开成就前 ${checked} 款`
  }
  const tagNames = await tagNamesPromise

  const unplayedPct = (stats.unplayed / stats.total * 100).toFixed(1)
  const priceText = (valuation.cents / 100).toFixed(2)
  const costPerHour = stats.minutes ? (valuation.cents / 100 / (stats.minutes / 60)).toFixed(2) : '暂无'
  const lastPlayedText = stats.lastPlayed
    ? `${moment.unix(stats.lastPlayed).format('YYYY-MM-DD')}（${moment.unix(stats.lastPlayed).fromNow()}）`
    : '未知'
  const tagsText = tagIds.map(id => tagNames.find(tag => tag.tagid == id)?.name).filter(Boolean).join('、') || '暂无'

  const topGames = stats.top.slice(0, 6).map((game, index) => ({
    appid: game.appid,
    name: items[game.appid]?.name || game.name,
    rank: String(index + 1).padStart(2, '0'),
    detail: `AppID ${game.appid}`,
    desc: `累计 ${formatHours(game.playtime_forever)}`
  }))
  const backlog = _.sampleSize(games.filter(game => !game.playtime_forever), 6).map(game => ({
    appid: game.appid,
    name: items[game.appid]?.name || game.name,
    detail: `AppID ${game.appid}`,
    desc: '尚未启动'
  }))

  return Render.render('report/index', {
    title: `${username} 的游戏库体检`,
    badge: `${stats.total} 款游戏`,
    summary: `最近游玩：${lastPlayedText}`,
    note: `${Config.other.countryCode} 区参考估值`,
    metrics: [
      { label: '累计游玩', value: formatHours(stats.minutes), sub: `已玩 ${stats.total - stats.unplayed} 款` },
      { label: '吃灰游戏', value: `${stats.unplayed} 款`, sub: `吃灰率 ${unplayedPct}%` },
      { label: '全成就游戏', value: achievementValue, sub: achievementSub },
      { label: '参考价值', value: priceText, sub: `${valuation.priced}/${stats.total} 款有标价` },
      { label: '每小时成本', value: costPerHour, sub: '按标价估算，非实付' },
      { label: '常玩偏好', value: tagsText.split('、')[0] || '暂无', sub: tagsText }
    ],
    sections: [
      {
        title: '常玩游戏排行',
        desc: '按累计游玩时长排列',
        layout: 'cards',
        items: topGames,
        empty: '还没有启动过游戏哦~'
      },
      {
        title: '随机吃灰推荐',
        desc: stats.unplayed ? '从尚未启动的游戏里挑几款试试吧' : '太强了，所有游戏均已启动',
        layout: 'cards',
        items: backlog,
        empty: '所有游戏均已启动~'
      }
    ],
    schinese: true
  })
}
