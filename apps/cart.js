import { App, Config, Render } from '#components'
import { api } from '#models'
import { accountOwner } from '../models/playerNames.js'
import { displayLimit } from '../models/layout/grid.js'
import { cartItems, withStoreCountry } from '../models/store.js'
import { cartSheet } from '../models/pictures/cart.js'

const appInfo = {
  id: 'cart',
  name: '购物车操作'
}

const rule = {
  modify: {
    reg: App.getReg('([添增]加|[删移][除出])购物车\\s*(\\d*)'),
    cfg: {
      tips: true,
      accessToken: true,
      appid: true
    },
    fnc: withStoreCountry(async (e, { accessToken, appid, country }) => {
      const infos = await api.IStoreBrowseService.GetItems([{ bundleid: appid }, { appid }])
      const info = infos[appid]
      if (!info) return `没有获取到${appid}的信息`
      const adding = e.msg.includes('加')
      if (adding && info.is_free) return `${info.name}是免费游戏哦, 直接入库吧`

      const option = info.best_purchase_option
      const key = option?.packageid ? 'packageid' : 'bundleid'
      const id = option?.[key]
      if (!id) return `${info.name || appid}暂时没有可购买的选项哦~`

      // 礼包和捆绑包可能同号，查询和操作后的验证都按同一种商品匹配。
      const matches = line => line[key] === id
      const cart = await api.IAccountCartService.GetCart(accessToken, country)
      const item = cart.line_items?.find(matches)
      if (adding) {
        if (item) return `${info.name}已经在购物车中~`
        const res = await api.IAccountCartService.AddItemsToCart(accessToken, { [key]: id }, country)
        return res.cart?.line_items?.some(matches) ? `已添加${info.name}到购物车~` : `添加${info.name}到购物车失败...`
      }

      if (!item) return `${info.name}没有在购物车中~`
      const res = await api.IAccountCartService.RemoveItemFromCart(accessToken, item.line_item_id, country)
      return res.line_items?.some(matches) ? `删除${info.name}失败...` : `删除${info.name}成功~`
    })
  },
  look: {
    reg: App.getReg('(查看|清空)购物车'),
    cfg: {
      accessToken: true
    },
    fnc: withStoreCountry(async (e, { accessToken, steamId, country }) => {
      if (e.msg.includes('清空')) {
        await api.IAccountCartService.DeleteCart(accessToken)
        return '已清空购物车~'
      }
      const cart = await api.IAccountCartService.GetCart(accessToken, country)
      const lines = cart?.line_items
      if (!lines?.length) return '购物车为空~'
      const visible = lines.slice(0, displayLimit(Config.other.hiddenLength))
      const [items, owner] = await Promise.all([
        cartItems(visible, country), accountOwner(e, steamId, Config.other.steamAvatar)
      ])
      const sheet = cartSheet({
        items, owner, country, count: lines.length, subtotal: cart.subtotal?.formatted_amount,
        invalid: cart.is_valid === false || lines.some(i => i.is_valid === false)
      })
      return Render.render('common/sheet', { sheet })
    })
  }
}

export const app = new App(appInfo, rule).create()
