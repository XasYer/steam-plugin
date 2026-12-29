import { App, Config, Render } from '#components'
import { api } from '#models'
import { accountOwner } from '../models/playerNames.js'
import { displayLimit } from '../models/layout/grid.js'
import { cartItems } from '../models/store.js'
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
    fnc: async (e, { accessToken, steamId, appid }) => {
      // 获取用户的地区代码
      const country = await api.IUserAccountService.GetUserCountry(accessToken, steamId)
      if (!country) {
        return '获取地区代码失败...'
      }
      // 获取packageid
      const infos = await api.IStoreBrowseService.GetItems([{ bundleid: appid }, { appid }])
      const info = infos[appid]
      if (!info) {
        return `没有获取到${appid}的信息`
      }
      const modifyType = e.msg.includes('加') ? 'add' : 'del'
      if (info.is_free && modifyType === 'add') {
        return `${info.name}是免费游戏哦, 直接入库吧`
      }
      if (!info.best_purchase_option) {
        return `${info.name || appid}暂时没有可购买的选项哦~`
      }
      const appType = info.best_purchase_option.packageid ? 'packageid' : 'bundleid'
      const packageid = info.best_purchase_option[appType]
      if (!packageid) {
        return `${info.name || appid}暂时没有可购买的选项哦~`
      }
      // 先检查有没有在购物车中
      const cart = await api.IAccountCartService.GetCart(accessToken, country)
      const item = cart.line_items?.find(i => i[appType] === packageid)
      if (modifyType === 'del') {
        if (item) {
          const res = await api.IAccountCartService.RemoveItemFromCart(accessToken, item.line_item_id, country)
          if (!res.line_items?.some(i => i[appType] === packageid)) {
            return `删除${info.name}成功~`
          } else {
            return `删除${info.name}失败...`
          }
        } else {
          return `${info.name}没有在购物车中~`
        }
      } else {
        if (!item) {
          // 加入购物车
          const res = await api.IAccountCartService.AddItemsToCart(accessToken, { [appType]: packageid }, country)
          if (res.cart?.line_items?.some(i => i[appType] === packageid)) {
            return `已添加${info.name}到购物车~`
          } else {
            return `添加${info.name}到购物车失败...`
          }
        } else {
          return `${info.name}已经在购物车中~`
        }
      }
    }
  },
  look: {
    reg: App.getReg('(查看|清空)购物车'),
    cfg: {
      accessToken: true
    },
    fnc: async (e, { accessToken, steamId }) => {
      const country = await api.IUserAccountService.GetUserCountry(accessToken, steamId)
      if (!country) {
        return '获取地区代码失败...'
      }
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
    }
  }
}

export const app = new App(appInfo, rule).create()
