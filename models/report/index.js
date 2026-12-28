import _ from 'lodash'
import moment from 'moment'
import { api, db, group, utils } from '#models'
import { Config, Render } from '#components'

export function compareSnapshots (before, after, { days = 7, since = 0 } = {}) {
  const beforeList = typeof before === 'string' ? JSON.parse(before) : (before || [])
  const previous = new Map(beforeList.map(game => [String(game.appid), game]))
  const gains = []
  const added = []
  const maxPeriodMinutes = Math.max(1, Number(days) || 7) * 24 * 60
  for (const game of after) {
    const old = previous.get(String(game.appid))
    const forever = Math.max(0, Number(game.playtime_forever || 0))
    let delta = 0
    if (old) {
      delta = Math.max(0, forever - Number(old.playtime_forever || 0))
    } else {
      added.push(game)
      // 游戏不在基线快照中时（可能是新购入，也可能是隐藏/私密游戏重新公开），
      // 绝不把历史累计时长直接算作本期游玩，优先用近两周游玩时长 playtime_2weeks 约束。
      const recent2Weeks = game.playtime_2weeks != null ? Math.max(0, Number(game.playtime_2weeks) || 0) : null
      const lastPlayed = Number(game.rtime_last_played || 0)
      if (recent2Weeks != null) {
        delta = Math.min(forever, recent2Weeks, maxPeriodMinutes)
      } else if (days > 14 && since > 0 && lastPlayed >= since) {
        delta = Math.min(forever, maxPeriodMinutes)
      }
    }
    if (delta) gains.push({ appid: String(game.appid), name: game.name, minutes: delta })
  }
  return {
    gains,
    added,
    minutes: gains.reduce((sum, game) => sum + game.minutes, 0)
  }
}

export async function captureGroup (botId, groupId) {
  const members = await group.getGroupMembers(botId, groupId)
  const readable = await group.getMemberLibraries(members)
  const now = moment()
  const day = now.format('YYYY-MM-DD')
  const existing = await db.report.getSnapshotMeta(groupId, day)
  const known = new Set(existing.filter(row => row.day === day).map(row => row.steamId))
  for (const member of readable) {
    if (known.has(String(member.steamId))) continue
    await db.report.saveSnapshot({
      groupId,
      steamId: member.steamId,
      userId: member.userId,
      day,
      capturedAt: now.unix(),
      games: member.games.map(game => ({
        appid: game.appid,
        name: game.name,
        playtime_forever: game.playtime_forever
      }))
    })
  }
  return { members, readable, now }
}

export async function buildGroupReport (botId, groupId, days, captured) {
  const { members, readable, now } = captured || await captureGroup(botId, groupId)
  if (!readable.length) return '暂时无法读取本群群友的公开游戏库哦~'

  const start = now.clone().subtract(days, 'days')
  // 先只查元数据选出每人唯一的基线快照，再精准读取对应基线的游戏列表，避免加载整段周期的所有快照 JSON。
  const metaList = await db.report.getSnapshotMeta(groupId, start.clone().subtract(1, 'day').format('YYYY-MM-DD'))
  const selectedBaselines = new Map()
  for (const member of readable) {
    const memberMeta = metaList.filter(
      row => row.steamId === String(member.steamId) && row.userId === String(member.userId) && Number(row.capturedAt) < now.unix()
    )
    const before = memberMeta.filter(row => Number(row.capturedAt) <= start.unix()).at(-1) || memberMeta[0]
    if (before) selectedBaselines.set(String(member.steamId), before)
  }

  const period = days === 7 ? '周' : '月'
  if (!selectedBaselines.size) {
    return `群${period}报已建立首批库存快照~ 已读取 ${readable.length}/${members.length} 位群友，下次有效快照即可统计新增游玩数据（群管理员可发送 #steam开启群报告推送 开启每日自动采集）`
  }

  const baselineRows = await db.report.getSnapshotsByKeys(
    groupId,
    [...selectedBaselines.values()].map(({ steamId, day }) => ({ steamId, day }))
  )
  const baselineByKey = new Map(baselineRows.map(row => [`${row.steamId}:${row.day}`, row]))

  const userDeltaEntries = []
  const gameTotals = new Map()
  const added = new Map()
  const achievementJobs = []
  let compared = 0
  let partial = 0
  let totalMinutes = 0

  for (const member of readable) {
    const meta = selectedBaselines.get(String(member.steamId))
    if (!meta) continue
    const before = baselineByKey.get(`${meta.steamId}:${meta.day}`)
    if (!before) continue
    compared++
    if (Math.abs(Number(before.capturedAt) - start.unix()) > 3600) partial++

    const delta = compareSnapshots(before.games, member.games, {
      days,
      since: Math.max(start.unix(), Number(before.capturedAt))
    })
    totalMinutes += delta.minutes
    if (delta.minutes) userDeltaEntries.push({ member, minutes: delta.minutes })

    for (const game of delta.gains) {
      const row = gameTotals.get(game.appid) || { appid: game.appid, name: game.name, minutes: 0 }
      row.minutes += game.minutes
      gameTotals.set(game.appid, row)
    }
    for (const game of delta.added) {
      const key = String(game.appid)
      const row = added.get(key) || { appid: key, name: game.name, count: 0 }
      row.count++
      added.set(key, row)
    }
    // 仅查本期实际玩过的前 5 款游戏并限制总量，控制大群的成就请求开销。
    for (const game of _.orderBy(delta.gains, 'minutes', 'desc').slice(0, 5)) {
      if (achievementJobs.length >= 50) break
      achievementJobs.push({ member, game, since: Math.max(start.unix(), Number(before.capturedAt)) })
    }
  }

  // 并发查询群友昵称/头像（仅限活跃或解锁成就的成员）
  const nameCache = new Map()
  const getName = async userId => {
    const key = String(userId)
    if (!nameCache.has(key)) {
      nameCache.set(key, await utils.bot.getUserName(botId, key, groupId) || key)
    }
    return nameCache.get(key)
  }

  const limit = Math.max(1, Number(Config.other.statsCount) || 10)
  const orderedDelta = _.orderBy(userDeltaEntries, 'minutes', 'desc').slice(0, limit)
  const [orderedUsers, coPlay] = await Promise.all([
    Promise.all(orderedDelta.map(async ({ member, minutes }) => ({
      name: await getName(member.userId),
      minutes,
      image: await utils.bot.getUserAvatar(botId, member.userId, groupId),
      isAvatar: true
    }))),
    db.report.getCoPlay(groupId, start.format('YYYY-MM-DD'))
  ])

  // 按可用 API Key 数量并发拉取玩家近期成就，再批量查询去重后的全球完成率。
  const concurrency = utils.request.getApiConcurrency()
  const unlockResults = await utils.request.mapConcurrent(achievementJobs, concurrency, async job => {
    const achievements = await api.ISteamUserStats.GetPlayerAchievements(job.game.appid, job.member.steamId).catch(() => [])
    const recent = achievements.filter(
      item => item.achieved === 1 && item.unlocktime > job.since && item.unlocktime <= now.unix()
    )
    return recent.length ? { job, recent } : null
  })
  const recentUnlocks = unlockResults.filter(Boolean)

  const uniqueAppids = _.uniq(recentUnlocks.map(entry => entry.job.game.appid))
  const globalEntries = await utils.request.mapConcurrent(uniqueAppids, concurrency, async appid => [
    appid,
    await api.ISteamUserStats.GetGlobalAchievementPercentagesForApp(appid).catch(() => [])
  ])
  const globalCache = new Map(globalEntries)

  const rare = []
  for (const { job, recent } of recentUnlocks) {
    const globalList = globalCache.get(job.game.appid) || []
    const matched = recent
      .map(achievement => ({
        achievement,
        percent: globalList.find(item => item.name === achievement.apiname)?.percent
      }))
      .filter(entry => entry.percent != null && Number(entry.percent) <= 5)
    if (!matched.length) continue
    const name = await getName(job.member.userId)
    for (const { achievement, percent } of matched) {
      rare.push({
        appid: job.game.appid,
        name: achievement.name || achievement.apiname,
        detail: `${name} · ${job.game.name}`,
        value: `${Number(percent).toFixed(1)}%`,
        sub: '全球完成率',
        percent: Number(percent)
      })
    }
  }

  const achievementQueries = achievementJobs.length
  const maxUserMinutes = orderedUsers[0]?.minutes || 1
  const coPlayCards = _.uniqBy(_.orderBy(coPlay, 'peak', 'desc'), 'appid')
    .slice(0, limit)
    .map((row, index) => ({
      appid: row.appid,
      name: row.name,
      rank: String(index + 1).padStart(2, '0'),
      detail: `AppID ${row.appid}`,
      desc: `同时在玩最多 ${row.peak} 人`
    }))

  const hotGames = _.orderBy([...gameTotals.values()], 'minutes', 'desc').slice(0, limit).map((row, index) => ({
    appid: row.appid,
    name: row.name,
    rank: String(index + 1).padStart(2, '0'),
    detail: `AppID ${row.appid}`,
    desc: `本期 ${group.formatHours(row.minutes)}`
  }))
  const addedGames = _.orderBy([...added.values()], 'count', 'desc').slice(0, limit).map((row, index) => ({
    appid: row.appid,
    name: row.name,
    rank: String(index + 1).padStart(2, '0'),
    detail: `AppID ${row.appid}`,
    desc: `${row.count} 人新增入库`
  }))
  const rareRows = _.orderBy(rare, 'percent', 'asc').slice(0, limit).map((row, index) => ({
    ...row,
    rank: String(index + 1).padStart(2, '0')
  }))

  return Render.render('report/index', {
    title: `Steam 群${period}报`,
    badge: `最近 ${days} 天`,
    summary: `${start.format('YYYY-MM-DD')} 至 ${now.format('YYYY-MM-DD')}`,
    note: `有效对比 ${compared}/${readable.length} 人${partial ? `（${partial} 人部分周期）` : ''}`,
    metrics: [
      { label: '本期总游玩', value: group.formatHours(totalMinutes), sub: `活跃 ${userDeltaEntries.length} 位群友` },
      { label: '新增入库', value: `${added.size} 款`, sub: `公开库 ${readable.length}/${members.length}` },
      { label: '稀有成就', value: `${rare.length} 个`, sub: `查询 ${achievementQueries} 个组合` }
    ],
    sections: [
      {
        title: '群友游玩时长榜',
        desc: '基于库存快照差值统计',
        layout: 'rows',
        items: orderedUsers.map((row, index) => ({
          rank: String(index + 1).padStart(2, '0'),
          name: row.name,
          value: group.formatHours(row.minutes),
          percent: Math.round(row.minutes / maxUserMinutes * 100),
          image: row.image,
          isAvatar: true
        })),
        empty: '本期暂无新增游玩时长'
      },
      {
        title: '本期热门游戏',
        desc: '按群内累计新增时长排列',
        layout: 'cards',
        items: hotGames,
        empty: '本期暂无热门游戏数据'
      },
      {
        title: '本期新增库存',
        desc: '按群内新增人数排列',
        layout: 'cards',
        items: addedGames,
        empty: '本期暂无新增库存'
      },
      {
        title: '本期稀有成就',
        desc: '全球完成率 ≤ 5%',
        layout: 'rows',
        items: rareRows,
        empty: '本期暂无解锁稀有成就'
      },
      {
        title: '群友同时游玩',
        desc: '来自游玩状态采样',
        layout: 'cards',
        items: coPlayCards,
        empty: '本期暂无同时游玩记录'
      }
    ],
    schinese: true
  })
}

/** 复用游玩状态轮询结果记录群友同时游玩峰值，不额外请求 Steam API。 */
export async function recordCoPlay (players, pushData) {
  const subscriptions = await db.subscription.list({ kind: 'report' })
  const groups = new Set(
    subscriptions
      .filter(item => group.checkPushAllowed(item.botId, item.groupId))
      .map(item => item.groupId)
  )
  if (!groups.size) return

  const bySteamId = new Map(players.filter(player => player?.gameid).map(player => [String(player.steamid), player]))
  for (const groupId of groups) {
    const games = new Map()
    const members = _.uniqBy(
      pushData.filter(item => String(item.groupId) === groupId && String(item.userId) !== '0'),
      'userId'
    )
    for (const member of members) {
      const player = bySteamId.get(String(member.steamId))
      if (!player) continue
      const appid = String(player.gameid)
      const row = games.get(appid) || { appid, name: player.gameextrainfo || appid, peak: 0 }
      row.peak++
      games.set(appid, row)
    }
    for (const row of games.values()) {
      if (row.peak >= 2) {
        await db.report.saveCoPlay({ ...row, groupId, day: moment().format('YYYY-MM-DD') })
      }
    }
  }
}
