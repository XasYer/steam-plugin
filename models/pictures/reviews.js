import moment from 'moment'
import { mix, wrapLines } from './sheet.js'
import { gamePage, gameFooter, section, mint, white, muted } from './games.js'

const red = '#ffa699'
const number = new Intl.NumberFormat('en-US')

// 只渲染纯文本，不加载评论中的链接、图片或远端 HTML。剧透内容保留遮挡。
function body (value) {
  return String(value || '').replace(/\r/g, '')
    .replace(/\[spoiler\][\s\S]*?(?:\[\/spoiler\]|$)/gi, '［剧透已隐藏］')
    .replace(/\[(img|previewimg|previewyoutube)(?:=[^\]]*)?\][\s\S]*?\[\/\1\]/gi, '［媒体］')
    .replace(/\[\/?(?:h[1-3]|b|u|i|strike|quote|list|olist|\*|url|table|tr|td|th|code|noparse)(?:=[^\]]*)?\]/gi, '')
    .replace(/\[hr\]/gi, '\n').replace(/[^\S\n]+/g, ' ').trim() || '（无文字内容）'
}

function overview (p, data) {
  const { name, image, fallback, summary = {} } = data
  const total = Number(summary.total_reviews) || 0
  const ratio = total ? Math.min(1, Math.max(0, (summary.total_positive || 0) / total)) : 0
  p.image(image, 32, 150, 896, 248, 22, { cover: 'right', art: 538, fallback })
  p.text(name, 62, 198, 372, 33, white, true, 'left', 19)
  if (total) {
    p.text((ratio * 100).toFixed(1) + '%', 61, 266, 195, 46, ratio >= 0.7 ? mint : white, true)
    p.text('好评率', 258, 274, 130, 20, muted)
    p.rect(63, 309, 335, 10, red, 5, true)
    p.rect(63, 309, 335 * ratio, 10, mint, 5, true)
    p.text(number.format(total) + ' 篇简体中文评测', 62, 356, 355, 19, muted)
  } else {
    p.text('暂无汇总评分', 62, 299, 356, 22, muted)
  }
}

export function reviewSheet (data) {
  const { appid, latest, authors, reviews, steamAvatar } = data
  const title = latest ? '最新评论' : '热门评论'
  const p = gamePage('reviews', title, '简体中文　·　AppID ' + appid, 960)
  overview(p, data)
  let y = section(p, 398, '玩家评测', reviews.length + ' 篇　·　' + (latest ? '最新发布优先' : '最有帮助优先'), 'comment')
  for (const review of reviews) {
    const { author = {}, voted_up: up } = review
    const user = authors.get(String(author.steamid))
    const face = steamAvatar && (user?.avatarmedium || user?.avatarfull)
    const minutes = author.playtime_at_review ?? author.playtime_forever
    const time = minutes == null ? '' : (author.playtime_at_review != null ? '评测时 ' : '累计 ') + (minutes / 60).toFixed(1) + ' 小时'
    const color = up ? mint : red
    const lines = wrapLines(body(review.review), 840, 22, 8)
    const h = 155 + lines.length * 34
    p.rect(32, y, 896, h, '#1b3046', 19)
    if (face) p.image(face, 58, y + 22, 54, 54, 27)
    const x = face ? 127 : 58
    p.text(user?.personaname || 'Steam 玩家', x, y + 33, 494, 23, white, true)
    p.text([time, review.refunded && '已退款', review.received_for_free && '免费获得'].filter(Boolean).join('　·　'), x, y + 66, 560, 17, muted)
    p.rect(744, y + 24, 158, 46, mix('#1b3046', color, 0.14), 13)
    p.icon(up ? 'like' : 'dislike', 769, y + 35, 23, color)
    p.text(up ? '推荐' : '不推荐', 802, y + 47, 85, 21, color, true)
    lines.forEach((line, i) => p.text(line, 59, y + 114 + i * 34, 842, 22, white, false, 'left', 18))
    y += h
    const date = review.timestamp_created
    p.text(date && moment.unix(date).format('YYYY.MM.DD') || '', 59, y - 32, 184, 17, muted)
    const votes = number.format(review.votes_up || 0) + ' 人觉得有用'
    const replies = number.format(review.comment_count || 0) + ' 条回复'
    p.text(votes + '　·　' + replies, 300, y - 32, 601, 17, muted, false, 'right')
    y += 15
  }
  return gameFooter(p, y - 15, '长评仅展示节选，时长以 Steam 记录为准')
}
