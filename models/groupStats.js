import { groupMembers, groupName } from './groupMembers.js'
import { api, utils } from '#models'
import { playerNames } from './playerNames.js'
import { asset } from './store.js'

const rankings = [
  ['gamePlayTotal', 'playTotal', '游戏 · 游玩次数', 'playing'],
  ['gamePlayTime', 'playTime', '游戏 · 游玩时长', 'clock'],
  ['userPlayTotal', 'playTotal', '群友 · 游玩次数', 'playing'],
  ['userPlayTime', 'playTime', '群友 · 游玩时长', 'clock'],
  ['userOnlineTotal', 'onlineTotal', '群友 · 上线次数', 'group'],
  ['userOnlineTime', 'onlineTime', '群友 · 在线时长', 'clock']
]

function player (row, lookup) {
  const { qq, steam, avatar } = lookup(row)
  return { ...playerNames(qq, steam, row.steamId || row.userId, row.userId), avatar }
}

function game (row, item, hero) {
  const fallback = utils.steam.getHeaderImgUrlByAppid(row.appid)
  const header = (item && asset(item, 'header')) || fallback
  const banner = hero && ((item && asset(item, 'library_hero')) || utils.steam.getHeaderImgUrlByAppid(row.appid, 'apps', 'library_hero.jpg'))
  return {
    name: row.name && row.name != row.appid ? row.name : item?.name || 'AppID ' + row.appid,
    image: banner || header, fallback: banner ? header : fallback, banner: !!banner
  }
}

export async function groupStats (event, stats, hour = new Date().getHours()) {
  const available = rankings.filter(([key]) => stats[key]?.length)
  if (!available.length) return
  const users = available.flatMap(([key]) => key.startsWith('user') ? stats[key] : [])
  const games = [...(stats.gamePlayTotal || []), ...(stats.gamePlayTime || [])]
  const appids = [...new Set(games.map(row => Number(row.appid)).filter(id => Number.isSafeInteger(id) && id > 0))]
  // 统计来自本地数据库。Steam 批量接口只补充展示资料，失败时仍可使用群昵称和默认封面。
  const [lookup, items] = await Promise.all([
    groupMembers(event, users),
    appids.length ? api.IStoreBrowseService.GetItems(appids, { include_assets: true }).catch(() => ({})) : {}
  ])
  const boards = available.map(([key, field, title, icon]) => {
    const isGame = key.startsWith('game')
    const time = field.endsWith('Time')
    const rows = stats[key].map((row, index) => {
      // 同一款游戏包揽双榜时，第二个横幅改用商店封面。
      const hero = !index && (key !== 'gamePlayTime' || row.appid !== stats.gamePlayTotal?.[0]?.appid)
      const info = isGame ? game(row, items[row.appid], hero) : player(row, lookup)
      const n = Math.max(0, Number(row[field]) || 0)
      const value = time ? (n > 0 && n < 360 ? '<0.1' : String(Math.round(n / 360) / 10)) : String(n)
      return { ...info, rank: index + 1, value, unit: time ? 'h' : '次' }
    })
    return { title, icon, isGame, time, rows }
  })
  const count = Math.max(...boards.map(board => board.rows.length))
  return {
    boards, night: hour < 6 || hour >= 18, group: groupName(event),
    summary: '累计排名 · 前 ' + count + ' 名'
  }
}
