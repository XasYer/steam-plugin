import { App, Render } from '#components'
import { api } from '#models'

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
      const data = await api.store.appreviews(appid, 20, e.msg.includes('最新'))
      const [, state, honor] = /data-tooltip-html="(.+?)">(.+?)<\//.exec(data.review_score) || []
      return await Render.render('review/index', {
        review: sanitizeReviewHtml(data.html),
        state,
        honor,
        appid
      })
    }
  }
}

function sanitizeReviewHtml (html) {
  if (typeof html !== 'string') return ''
  return html
    .replace(/<(script|iframe|object|embed|style|link|meta|base)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|iframe|object|embed|link|meta|base)\b[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(["'])\s*(?:javascript|vbscript):[\s\S]*?\2/gi, '$1=$2#$2')
}

export const app = new App(appInfo, rule).create()
