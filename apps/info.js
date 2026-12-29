import moment from 'moment'
import { segment } from '#lib'
import { utils, api } from '#models'
import { App, Config, Render } from '#components'
import { countryName } from '../models/info/countries.js'
import { storeDetail, storePack } from '../models/store.js'
import { packSheet } from '../models/pictures/pack.js'
import { boundUserId, qqNickname } from '../models/playerNames.js'

const appInfo = {
  id: 'info',
  name: 'Steam信息'
}

async function gameDetail (appid) {
  const data = await storeDetail(appid, Config.other.countryCode)
  return data ? Render.render('store/index', data) : false
}

// 两次查询之间可能切换游戏。以玩家摘要为准，迷你资料只补充当前游戏的活动。
function gameActivity (info, game) {
  if (!info.gameid || info.gameid === '0' || typeof game?.rich_presence !== 'string') return ''
  // 社区通常只在封面路径里提供 AppID，缺少 ID 时再对照游戏名。
  const appid = game.appid || (typeof game.logo === 'string' && game.logo.match(/\/apps\/(\d+)\//)?.[1])
  if (appid && String(appid) !== String(info.gameid)) return ''
  if (!appid && game.name && info.gameextrainfo && game.name !== info.gameextrainfo) return ''
  return game.rich_presence.replace(/\s+/g, ' ').trim()
}

async function profileDetails (info) {
  const friendCode = utils.steam.getFriendCode(info.steamid)
  const result = await api.community.miniprofile(friendCode, true).catch(() => null)
  const mini = typeof result === 'object' ? result : null
  // 等级 0 有效。社区请求失败、返回 HTML 或缺少等级时才调用原接口。
  const level = Number.isSafeInteger(mini?.level) && mini.level >= 0
    ? mini.level
    : await api.IPlayerService.GetSteamLevel(info.steamid).catch(() => null)
  return { friendCode, level, richPresence: gameActivity(info, mini?.in_game) }
}

const rule = {
  urlGameInfo: {
    reg: /store\.steampowered\.com\/(?:agecheck\/)?(app|sub|bundle)\/(\d+)\b/i,
    fnc: async e => {
      const [, match, appid] = rule.urlGameInfo.reg.exec(e.msg)
      const type = match.toLowerCase()
      if (type === 'app') return gameDetail(appid)
      const key = type === 'sub' ? 'packageid' : 'bundleid'
      const items = await api.IStoreBrowseService.GetItems({ [key]: appid }, {
        include_assets: true, include_release: true, include_included_items: true,
        included_item_data_request: { include_assets: true, include_release: true }
      }).catch(() => ({}))
      const info = items[appid]
      if (!info) return false
      const pack = storePack(info, type, appid, Config.other)
      // 部分旧响应只有各项名称，沿用可复制的文字列表。出图失败也保留全部明细。
      if (info.id || pack.games.some(game => game.appid)) {
        const image = await Render.render('common/sheet', { sheet: packSheet(pack) })
        if (image && image !== Config.tips?.makeImageFailedTips) return image
      }
      const kind = pack.kind
      const msg = []
      if (info.assets?.asset_url_format && info.assets.header) {
        const path = info.assets.asset_url_format.replace(/\$\{FILENAME\}/, info.assets.header)
        msg.push(segment.image(utils.steam.getStaticUrl(path)))
      }
      msg.push([
        `${kind}名称: ${info.name}`,
        `${kind}价格: ${getPrice(info)}`,
        '包含游戏:',
        ...(info.included_items?.included_apps || []).map(i => `${i.name}: ${getPrice(i)}`)
      ].join('\n'))
      return msg
    }
  },
  appidInfo: {
    reg: App.getReg('(?:游戏|game|apps?)(?:详细|info|信息|详情)\\s*(\\d+)'),
    cfg: {
      appid: true
    },
    fnc: async (e, { appid }) => {
      return await gameDetail(appid) || `没有找到${appid}相关信息`
    }
  },
  code: {
    reg: App.getReg('我的(steamid|好友码)'),
    cfg: {
      steamId: true
    },
    fnc: async (e, { steamId }) => `steamId: ${steamId}\n好友码: ${utils.steam.getFriendCode(steamId)}`
  },
  info: {
    reg: App.getReg('(?:信息|状态|info|status)\\s*(\\d*)'),
    cfg: {
      tips: true,
      steamId: true
    },
    fnc: async (e, options) => {
      const { steamId } = options
      const [info] = await api.ISteamUser.GetPlayerSummaries(steamId)
      if (!info) {
        return `没有获取到${steamId}的信息, 看看有没有输错?`
      }
      if (info.communityvisibilitystate !== 3) {
        return `${info.personaname}个人资料未公开`
      }

      const uid = boundUserId(e, options)
      const [bg, details, qqName] = await Promise.all([
        api.IPlayerService.GetProfileItemsEquipped(steamId).catch(() => ({})),
        profileDetails(info),
        qqNickname(e, uid)
      ])
      const avatar = utils.steam.getStaticUrl(bg.animated_avatar?.image_small) || info.avatarfull
      const created = info.timecreated && moment.unix(info.timecreated)
      return Render.render('info/index', {
        steamId: info.steamid,
        ...details,
        background: utils.steam.getStaticUrl(bg.mini_profile_background?.image_large || bg.mini_profile_background?.image_small),
        frame: utils.steam.getStaticUrl(bg.avatar_frame?.image_small),
        avatar: Config.other.steamAvatar ? avatar : uid && await utils.bot.getUserAvatar(e.self_id, uid, e.group_id),
        staticAvatar: Config.other.steamAvatar ? info.avatarfull : '',
        name: info.personaname || qqName,
        qqName: info.personaname && qqName !== info.personaname.trim() ? qqName : '',
        status: utils.steam.getPersonaState(info.personastate),
        gameId: info.gameid,
        gameName: info.gameextrainfo,
        createTime: created ? created.format('YYYY-MM-DD HH:mm:ss') : '',
        years: created ? moment().diff(created, 'years') : 0,
        lastTime: (info.lastlogoff && info.personastate === 0) ? moment.unix(info.lastlogoff).format('YYYY-MM-DD HH:mm:ss') : '',
        country: info.loccountrycode ? countryName(info.loccountrycode) : '',
        backgroundWebm: utils.steam.getStaticUrl(bg.mini_profile_background?.movie_webm),
        toGif: Config.gif.infoGif
      })
    }
  }
}

export const app = new App(appInfo, rule).create()

function getPrice (info) {
  let price
  if (info.is_free) {
    price = '免费'
  } else if (info.best_purchase_option) {
    if (info.best_purchase_option.discount_pct) {
      price = `原价: ${info.best_purchase_option.formatted_original_price} 现价: ${info.best_purchase_option.formatted_final_price} (-${info.best_purchase_option.discount_pct}%)`
    } else {
      price = info.best_purchase_option.formatted_final_price
    }
  } else if (info.release?.is_coming_soon) {
    price = '暂未发售'
  } else {
    price = '未知'
  }
  return price
}
