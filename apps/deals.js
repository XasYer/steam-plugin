import { App } from '#components'
import { db, deals, group, utils } from '#models'

const appInfo = {
  id: 'deals',
  name: '优惠助手'
}

const rule = {
  giveaways: {
    reg: App.getReg('(?:喜加一|限免游戏|免费赠送)'),
    cfg: {
      apiKey: false,
      tips: true
    },
    fnc: async e => {
      const items = await deals.giveaways()
      if (!items.length) return '暂时没有检测到 Steam 限时赠送游戏哦~'
      if (items.length >= 3) {
        const nodes = [
          `共检测到 ${items.length} 款 Steam 限时免费 / 赠 Key 活动（领取条件与地区限制以页面为准）：`,
          ...items.slice(0, 15).map((item, i) => `${i + 1}. ${item.name}\n来源：${item.source}\n截止：${item.end || '待确认'}\n${item.link}`)
        ]
        return utils.bot.replySmart(e, nodes, { title: `Steam 喜加一（共 ${items.length} 款）`, forceForward: true })
      }
      return deals.formatGiveaways(items)
    }
  },
  historyLow: {
    reg: App.getReg('(?:史低|历史最低价)\\s+(.+)'),
    cfg: {
      apiKey: false,
      tips: true
    },
    fnc: async e => {
      const appid = await group.resolveAppid(rule.historyLow.reg.exec(e.msg)[1])
      if (!appid) return '没有找到这个游戏哦~'
      const price = await deals.currentPrice(appid)
      if (!price) return '该游戏免费或暂时没有可读取的商店售价~'
      return deals.formatPriceHistory(price, await deals.priceHistory(price))
    }
  },
  watchPrice: {
    reg: App.getReg('订阅价格\\s+(\\d+(?:\\.\\d{1,2})?)\\s+(.+)'),
    cfg: {
      group: true,
      apiKey: false
    },
    fnc: async e => {
      if (!group.canManage(e)) return '需要群管理员或机器人主人才能操作哦~'
      if (!group.checkPushAllowed(e.self_id, e.group_id)) return '本群或 Bot 未开启推送权限~'
      const [, limit, query] = rule.watchPrice.reg.exec(e.msg)
      const cents = Math.round(Number(limit) * 100)
      if (!Number.isSafeInteger(cents) || cents > 2147483647) return '价格范围无效哦~'
      const appid = await group.resolveAppid(query)
      if (!appid) return '没有找到这个游戏哦~'
      const price = await deals.currentPrice(appid)
      if (!price) return '该游戏没有可订阅的商店售价~'
      await deals.priceHistory(price)
      await db.subscription.subscribe(e.group_id, e.self_id, 'targetPrice', appid, {
        cents,
        currency: price.currency,
        country: price.country,
        name: price.name
      })
      return `已订阅 ${price.name}，售价 ≤ ${group.formatMoney(cents, price.currency)} 时提醒（当前 ${group.formatMoney(price.cents, price.currency)}）~`
    }
  },
  watchLow: {
    reg: App.getReg('订阅史低\\s+(.+)'),
    cfg: {
      group: true,
      apiKey: false
    },
    fnc: async e => {
      if (!group.canManage(e)) return '需要群管理员或机器人主人才能操作哦~'
      if (!group.checkPushAllowed(e.self_id, e.group_id)) return '本群或 Bot 未开启推送权限~'
      const appid = await group.resolveAppid(rule.watchLow.reg.exec(e.msg)[1])
      if (!appid) return '没有找到这个游戏哦~'
      const price = await deals.currentPrice(appid)
      if (!price) return '该游戏没有可订阅的商店售价~'
      await deals.priceHistory(price)
      await db.subscription.subscribe(e.group_id, e.self_id, 'low', appid, {
        currency: price.currency,
        country: price.country,
        name: price.name
      })
      return `已订阅 ${price.name} 的新低和平史低提醒（当前 ${group.formatMoney(price.cents, price.currency)}）~`
    }
  },
  deleteWatch: {
    reg: App.getReg('取消订阅(价格|史低)\\s+(.+)'),
    cfg: {
      group: true,
      apiKey: false
    },
    fnc: async e => {
      if (!group.canManage(e)) return '需要群管理员或机器人主人才能操作哦~'
      const [, mode, query] = rule.deleteWatch.reg.exec(e.msg)
      const appid = await group.resolveAppid(query)
      if (!appid) return '没有找到这个游戏哦~'
      const count = await db.subscription.unsubscribe(e.group_id, mode === '价格' ? 'targetPrice' : 'low', appid)
      return count ? '已取消订阅~' : '本群没有该项订阅哦~'
    }
  },
  wishlistDeals: {
    reg: App.getReg('(?:共同愿望单优惠|群愿望单优惠)'),
    cfg: {
      group: true,
      tips: true
    },
    fnc: async e => group.runSingleFlight(`wishlistDeals:${e.group_id}`, async () => {
      const result = await deals.sharedWishlist(e.self_id, e.group_id)
      return deals.renderWishlistDeals('群友共同愿望单优惠', result)
    })
  },
  dealSubscription: {
    reg: App.getReg('(开启|关闭)(喜加一|共同愿望单优惠)推送'),
    cfg: {
      group: true,
      apiKey: false
    },
    fnc: async e => {
      if (!group.canManage(e)) return '需要群管理员或机器人主人才能操作哦~'
      const [, action, type] = rule.dealSubscription.reg.exec(e.msg)
      const kind = type === '喜加一' ? 'giveaway' : 'wishlist'
      if (action === '关闭') {
        await db.subscription.unsubscribe(e.group_id, kind)
        return `已关闭${type}推送~`
      }
      if (!group.checkPushAllowed(e.self_id, e.group_id)) return '本群或 Bot 未开启推送权限~'
      await db.subscription.subscribe(e.group_id, e.self_id, kind)
      return `已开启${type}推送~`
    }
  },
  dealList: {
    reg: App.getReg('优惠订阅列表'),
    cfg: {
      group: true,
      apiKey: false
    },
    fnc: async e => {
      const rows = (await db.subscription.list({ groupId: String(e.group_id) }))
        .filter(row => ['targetPrice', 'low', 'giveaway', 'wishlist'].includes(row.kind))
      if (!rows.length) {
        return '本群还没有优惠订阅哦~\n管理员可发 #steam订阅史低 游戏名、#steam订阅价格 30 游戏名 或 #steam开启喜加一推送'
      }
      const lines = rows.map(row => {
        if (row.kind === 'targetPrice') return `${row.config.name} · ≤ ${group.formatMoney(row.config.cents, row.config.currency)}（${row.target}）`
        if (row.kind === 'low') return `${row.config.name} · 史低（${row.target}）`
        return row.kind === 'giveaway' ? '喜加一推送' : '共同愿望单优惠推送'
      })
      if (lines.length >= 6) {
        return utils.bot.replySmart(e, [`本群共有 ${lines.length} 项优惠订阅：`, ...lines], { title: '本群 Steam 优惠订阅列表', forceForward: true })
      }
      return ['本群优惠订阅', ...lines].join('\n')
    }
  }
}

export const app = new App(appInfo, rule).create()
