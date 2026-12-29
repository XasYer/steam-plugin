import { App, Config, Render } from '#components'
import { categories, featuredStore } from '../models/discounts.js'

const appInfo = {
  id: 'discounts',
  name: '优惠'
}

const discountsReg = App.getReg(`(特惠|${categories.map(item => item.title).join('|')})`)

const rule = {
  discounts: {
    reg: discountsReg,
    cfg: {
      tips: true
    },
    fnc: async e => {
      const [, command] = discountsReg.exec(e.msg)
      const store = await featuredStore(command, Config.other)
      if (!store) return `暂无${command}数据`
      return Render.render('discounts/index', store)
    }
  }
}

export const app = new App(appInfo, rule).create()
