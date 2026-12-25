import _ from 'lodash'
import { App, Config, Render } from '#components'
import { api, group, utils } from '#models'

const appInfo = {
  id: 'coop',
  name: '开黑助手'
}

const rule = {
  commonGames: {
    reg: App.getReg('共同游戏\\s*'),
    cfg: {
      group: true,
      tips: true
    },
    fnc: async e => {
      const target = e.at ? utils.bot.getAtUid(e.at, e.user_id) : null
      const pairKey = target && String(target) !== String(e.user_id)
        ? [String(e.user_id), String(target)].sort().join(':')
        : 'all'
      return group.runSingleFlight(`common:${e.group_id}:${pairKey}`, async () => {
        const members = await group.getGroupMembers(e.self_id, e.group_id)
        const selected = target && String(target) !== String(e.user_id)
          ? members.filter(member => [String(target), String(e.user_id)].includes(String(member.userId)))
          : members
        if (selected.length < 2) {
          return '至少需要两名群友绑定 Steam 哦（可 @ 一位群友比较，发送 #steam绑定帮助 查看绑定教程）~'
        }
        const visible = await group.getMemberLibraries(selected)
        if (visible.length < 2) {
          return '至少需要两个公开可读的游戏库才能比较哦（请在 Steam 隐私设置中公开「游戏详情」）~'
        }
        const games = group.aggregateOwnedGames(visible).filter(game => game.owners.length >= 2)
        if (!games.length) {
          return `已读取 ${visible.length}/${selected.length} 个游戏库，暂时没有找到共同拥有的游戏~`
        }
        const limit = Math.max(1, Number(Config.other.statsCount) || 10)
        return Render.render('report/index', {
          title: '群友共同游戏',
          badge: `共 ${games.length} 款`,
          summary: `成功读取 ${visible.length}/${selected.length} 个公开游戏库`,
          note: '按拥有人数排列',
          sections: [{
            layout: 'cards',
            items: games.slice(0, limit).map((game, index) => ({
              appid: game.appid,
              name: game.name,
              rank: String(index + 1).padStart(2, '0'),
              detail: `${game.owners.length} 人拥有`,
              desc: `累计 ${group.formatHours(game.minutes)}`
            }))
          }],
          schinese: true
        })
      })
    }
  },
  coopRecommend: {
    reg: App.getReg('(?:开黑推荐|联机推荐)'),
    cfg: {
      group: true,
      tips: true
    },
    fnc: async e => group.runSingleFlight(`coop:${e.group_id}`, async () => {
      const members = await group.getGroupMembers(e.self_id, e.group_id)
      if (members.length < 2) {
        return '至少需要两名群友绑定 Steam 才能推荐开黑哦（发送 #steam绑定帮助 查看绑定教程）~'
      }
      const visible = await group.getMemberLibraries(members)
      const statuses = await api.ISteamUser.GetPlayerSummaries(visible.map(member => member.steamId)).catch(() => [])
      const online = new Set(statuses.filter(player => Number(player.personastate) > 0).map(player => String(player.steamid)))
      for (const member of visible) {
        member.online = online.has(String(member.steamId))
      }
      const candidates = group.aggregateOwnedGames(visible).filter(game => game.owners.length >= 2)
      if (!candidates.length) {
        return '暂时没有在公开游戏库里找到共同拥有的游戏~'
      }
      const info = await api.IStoreBrowseService.GetItems(candidates.map(game => game.appid), { include_assets: true })
      const games = _.shuffle(candidates.filter(game => group.isMultiplayer(info[game.appid])))
        .sort((a, b) => b.online - a.online || b.owners.length - a.owners.length)
      if (!games.length) {
        return '共同拥有的游戏里暂时没有检测到支持多人联机的作品~'
      }
      const limit = Math.max(1, Number(Config.other.rollGameCount) || 3)
      return Render.render('report/index', {
        title: '今晚开黑推荐',
        badge: `推荐 ${Math.min(limit, games.length)} 款`,
        summary: `已读取 ${visible.length}/${members.length} 个游戏库${statuses.length ? '' : '，在线状态暂不可用'}`,
        note: '优先当前在线与拥有人数',
        sections: [{
          layout: 'cards',
          items: games.slice(0, limit).map((game, index) => ({
            appid: game.appid,
            name: info[game.appid]?.name || game.name,
            rank: String(index + 1).padStart(2, '0'),
            detail: `${game.owners.length} 人拥有`,
            desc: `累计 ${group.formatHours(game.minutes)}`,
            accent: statuses.length ? `${game.online} 人在线` : '在线未知'
          }))
        }]
      })
    })
  },
  whoOwns: {
    reg: App.getReg('谁有\\s+(.+)'),
    cfg: {
      group: true,
      tips: true
    },
    fnc: async e => {
      const appid = await group.resolveAppid(rule.whoOwns.reg.exec(e.msg)[1])
      if (!appid) return '没有找到这个游戏哦~'
      const members = await group.getGroupMembers(e.self_id, e.group_id)
      const visible = await group.getMemberLibraries(members)
      const selected = visible
        .map(member => ({
          member,
          game: member.games.find(item => String(item.appid) === appid)
        }))
        .filter(item => item.game)
        .sort((a, b) => (b.game.playtime_forever || 0) - (a.game.playtime_forever || 0))
      const info = await api.store.appdetails(appid)
      const title = info.name || `AppID ${appid}`
      if (!selected.length) {
        return `已读取 ${visible.length}/${members.length} 个游戏库，本群暂时还没有人拥有 ${title}~`
      }
      const rows = await Promise.all(selected.map(async ({ member, game }, index) => ({
        rank: String(index + 1).padStart(2, '0'),
        name: await utils.bot.getUserName(e.self_id, member.userId, e.group_id) || member.userId,
        detail: `SteamID ${member.steamId}`,
        value: group.formatHours(game.playtime_forever),
        image: await utils.bot.getUserAvatar(e.self_id, member.userId, e.group_id),
        isAvatar: true
      })))
      return Render.render('report/index', {
        title: `${title} · 群友拥有情况`,
        badge: `${selected.length} 人拥有`,
        summary: `已读取 ${visible.length}/${members.length} 个公开游戏库`,
        note: '按游玩时长排列',
        sections: [{
          layout: 'rows',
          items: rows
        }]
      })
    }
  },
  achievementRank: {
    reg: App.getReg('成就排行\\s+(.+)'),
    cfg: {
      group: true,
      tips: true
    },
    fnc: async e => {
      const appid = await group.resolveAppid(rule.achievementRank.reg.exec(e.msg)[1])
      if (!appid) return '没有找到这个游戏哦~'
      const members = await group.getGroupMembers(e.self_id, e.group_id)
      const infoPromise = api.store.appdetails(appid).catch(() => ({}))
      const fetched = await utils.request.mapConcurrent(members, utils.request.getApiConcurrency(), async member => {
        const achievements = await api.ISteamUserStats.GetPlayerAchievements(appid, member.steamId).catch(() => null)
        if (!achievements?.length) return null
        const unlocked = achievements.filter(a => a.achieved === 1).length
        return {
          member,
          unlocked,
          total: achievements.length,
          ratio: unlocked / achievements.length
        }
      })
      const rows = fetched.filter(Boolean)
      if (!rows.length) {
        return '暂时没有查到本群成员这款游戏的公开成就数据~'
      }
      rows.sort((a, b) => b.ratio - a.ratio || b.unlocked - a.unlocked)
      const limit = Math.max(1, Number(Config.other.statsCount) || 10)
      const info = await infoPromise
      const items = await Promise.all(rows.slice(0, limit).map(async (row, index) => ({
        rank: String(index + 1).padStart(2, '0'),
        name: await utils.bot.getUserName(e.self_id, row.member.userId, e.group_id) || row.member.userId,
        value: `${(row.ratio * 100).toFixed(1)}%`,
        sub: `${row.unlocked}/${row.total}`,
        percent: Number((row.ratio * 100).toFixed(1)),
        image: await utils.bot.getUserAvatar(e.self_id, row.member.userId, e.group_id),
        isAvatar: true
      })))
      return Render.render('report/index', {
        title: `${info.name || `AppID ${appid}`} · 成就排行`,
        badge: `${rows.length} 人上榜`,
        summary: `已查询 ${rows.length}/${members.length} 位群友的公开成就`,
        note: '按成就完成率排列',
        sections: [{
          layout: 'rows',
          items
        }]
      })
    }
  }
}

export const app = new App(appInfo, rule).create()
