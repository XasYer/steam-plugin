import { App, Config, Render } from '#components'
import { searchStore } from '../models/store.js'

const appInfo = {
  id: 'search',
  name: '搜索'
}

const rule = {
  search: {
    reg: App.getReg('(?:搜索|search|查找|find)\\s*(.*)'),
    cfg: {
      tips: true,
      apiKey: false
    },
    fnc: async e => {
      const name = rule.search.reg.exec(e.msg)[1].trim()
      if (!name) {
        return '要搜什么?'
      }
      const data = await searchStore(name, Config.other)
      if (!data) return '没有搜索到相关的游戏, 换个关键词试试?'
      return Render.render('store/index', data)
    }
  }
}

export const app = new App(appInfo, rule).create()
