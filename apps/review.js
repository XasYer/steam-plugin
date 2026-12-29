import { App, Config, Render } from '#components'
import { api, utils } from '#models'
import { displayLimit } from '../models/gridColumns.js'
import { reviewSheet } from '../models/pictures/reviews.js'

const appInfo = {
  id: 'review',
  name: '评论'
}

const rule = {
  review: {
    reg: App.getReg('(?:最新|热门)?评论\\s*(\\d*)'),
    cfg: {
      tips: true,
      appid: true
    },
    fnc: async (e, { appid }) => {
      const latest = e.msg.includes('最新')
      const limit = Math.min(20, displayLimit(Config.other.hiddenLength))
      const { reviews = [], query_summary: summary } = await api.IUserReviewsService.GetAppReviews(appid, limit, latest)
      if (!reviews.length) return '暂无简体中文评论'
      const visible = reviews.slice(0, limit)
      const ids = [...new Set(visible.map(r => r.author?.steamid).filter(Boolean))]
      const [profiles, games] = await Promise.all([
        ids.length ? api.ISteamUser.GetPlayerSummaries(ids).catch(() => []) : [],
        utils.steam.getGameSchineseInfo([appid]).catch(() => ({}))
      ])
      const authors = new Map(profiles.map(user => [String(user.steamid), user]))
      const sheet = reviewSheet({
        appid, latest, summary, reviews: visible, authors, steamAvatar: Config.other.steamAvatar,
        name: games[appid]?.name || 'Steam 游戏',
        image: utils.steam.getHeaderImgUrlByAppid(appid, 'apps', games[appid]?.header),
        fallback: utils.steam.getHeaderImgUrlByAppid(appid)
      })
      return Render.render('common/sheet', { sheet })
    }
  }
}

export const app = new App(appInfo, rule).create()
