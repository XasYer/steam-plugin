import { App, Render } from '#components'
import { playedChart, salesChart, monthlyChart, annualChart } from '../models/charts.js'

function command (pattern, load) {
  const reg = App.getReg(pattern)
  return {
    reg,
    cfg: { tips: true, apiKey: false },
    fnc: async e => {
      const result = await load(...reg.exec(e.msg).slice(1))
      return typeof result === 'string' ? result : Render.render('charts/index', result)
    }
  }
}

const suffix = '(?:排行榜?|榜)单?'
const rule = {
  mostplayed: command('(当前|[每当][日天])?(?:热玩|在线人数|玩家数量?)' + suffix,
    period => playedChart(!!period && period !== '当前')),
  topsellers: command('([本上每]?周)?热销' + suffix, period => salesChart(period === '上周')),
  topnewreleases: command('最?(?:热门)?新品' + suffix + '\\s*(?:(\\d{4})[-./年\\s]?(\\d{1,2})月?)?', monthlyChart),
  bestOfYear: command('年度\\s*最?([畅热]销|新品|VR|抢先体验|热玩|(?:Steam\\s*)?DECK|控制器|试用版|试玩版|DLC)?' +
    '(?:游戏)?(?:' + suffix + ')?\\s*(?:(\\d{4})年?)?', annualChart)
}

export const app = new App({ id: 'charts', name: '排行榜' }, rule).create()
