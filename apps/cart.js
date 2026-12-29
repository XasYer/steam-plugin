import { App, Config, Render } from '#components'
import { accountOwner } from '../models/playerNames.js'
import { displayLimit } from '../models/layout/grid.js'
import { cartItems, withStoreCountry } from '../models/store.js'
import { modifyCart, clearCart, readCart } from '../models/cart.js'
import { cartSheet } from '../models/pictures/cart.js'

const appInfo = {
  id: 'cart',
  name: '购物车操作'
}

const rule = {
  modify: {
    reg: App.getReg('([添增]加|[删移][除出])购物车\\s*(app|sub|bundle)?\\s*(\\d*)'),
    cfg: {
      tips: true,
      apiKey: false,
      accessToken: true,
      appid: true
    },
    fnc: withStoreCountry((e, { accessToken, appid, country }) => {
      const [, action, type] = rule.modify.reg.exec(e.msg)
      return modifyCart(action.endsWith('加'), type?.toLowerCase(), appid, accessToken, country)
    })
  },
  look: {
    reg: App.getReg('(查看|清空)购物车'),
    cfg: {
      apiKey: false,
      accessToken: true
    },
    fnc: withStoreCountry(async (e, { accessToken, steamId, country }) => {
      if (e.msg.includes('清空')) return clearCart(accessToken, country)
      const cart = await readCart(accessToken, country)
      const lines = cart.line_items
      if (!lines.length) return '购物车为空~'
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
