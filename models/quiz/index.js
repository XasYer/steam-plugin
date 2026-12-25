import _ from 'lodash'
import moment from 'moment'
import { api, group, utils } from '#models'

export const modes = {
  游戏: 'screenshot',
  截图: 'screenshot',
  差评: 'review',
  价格: 'price',
  在线人数: 'players',
  群友游戏: 'friend'
}

export function normalizeAnswer (value) {
  return String(value).normalize('NFKC').toLowerCase().replace(/[\p{P}\p{S}\s]/gu, '')
}

export function matchesAnswer (question, value) {
  if (question.mode === 'price' || question.mode === 'players') {
    const cleaned = String(value).trim().replace(/^[¥￥$€£]/, '').replace(/[,，]/g, '')
    if (!/^\d+(?:\.\d+)?$/.test(cleaned)) return false
    const num = Number(cleaned)
    if (question.mode === 'price') return Math.round(num * 100) === question.answer
    return Math.abs(num - question.answer) <= Math.max(1, Math.round(question.answer * 0.05))
  }
  const normalized = normalizeAnswer(value)
  return Boolean(normalized) && question.answers.some(candidate => normalizeAnswer(candidate) === normalized)
}

export async function createQuestion (mode, e) {
  if (mode === 'friend') {
    const members = await group.getMemberLibraries(await group.getGroupMembers(e.self_id, e.group_id))
    const member = _.sample(members.filter(item => item.games.some(game => game.playtime_forever > 0)))
    if (!member) return null
    const topGame = _.maxBy(member.games, 'playtime_forever')
    const name = await utils.bot.getUserName(e.self_id, member.userId, e.group_id) || member.userId
    return {
      mode,
      appid: String(topGame.appid),
      answers: [topGame.name || String(topGame.appid)],
      clue: `猜猜 ${name} 游玩时长最长的游戏（${(topGame.playtime_forever / 60).toFixed(0)} 小时）`
    }
  }

  const chart = await api.ISteamChartsService.GetGamesByConcurrentPlayers()
  for (const candidate of _.sampleSize(chart.ranks || [], 12)) {
    const appid = String(candidate.appid)
    const item = await api.store.appdetails(appid).catch(() => null)
    if (!item?.name || item.type !== 'game') continue
    // 跳过成人或年龄限制内容，避免群聊出题不适宜。
    const ratings = item.content_descriptors?.ids || []
    if (Number(item.required_age) > 0 || ratings.some(id => [1, 3, 4].includes(Number(id)))) continue

    const question = {
      mode,
      appid,
      name: item.name,
      answers: [item.name, candidate.item?.name].filter(Boolean),
      clue: '',
      detail: item.genres?.map(genre => genre.description).join('、') || ''
    }

    if (mode === 'screenshot') {
      question.image = _.sample(item.screenshots || [])?.path_full
      if (!question.image) continue
      question.clue = '看截图猜 Steam 游戏！'
    } else if (mode === 'review') {
      const result = await api.store.reviewData(appid, 'negative', 30).catch(() => null)
      const reviews = result?.reviews?.length ? result.reviews : await api.community.getNegativeReviews(appid).catch(() => [])
      const picked = _.sample(reviews.filter(entry => {
        const text = String(entry.review || '')
        const normalized = normalizeAnswer(text)
        return text.length >= 12 && text.length <= 180 && !question.answers.some(name => normalizeAnswer(name) && normalized.includes(normalizeAnswer(name)))
      }))
      if (!picked) continue
      question.clue = `根据这条 Steam 差评猜游戏：\n「${picked.review}」`
    } else if (mode === 'price') {
      const price = group.priceAmount(item)
      if (!price || price.cents === 0) continue
      question.answer = price.cents
      question.answerText = group.formatMoney(price.cents, price.currency)
      question.clue = `猜《${item.name}》当前售价（${price.currency}，输入数字）`
    } else if (mode === 'players') {
      const count = await api.ISteamUserStats.GetNumberOfCurrentPlayers(appid).catch(() => false)
      if (count === false || !Number.isFinite(Number(count)) || count <= 0) continue
      question.answer = Number(count)
      question.answerText = `${count} 人（出题时）`
      question.clue = `猜《${item.name}》出题时的 Steam 在线人数（误差 ±5% 内算正确）`
    }
    return question
  }
  return null
}

export function reveal (question) {
  const answer = question.answerText || question.answers[0]
  return `${answer}\nhttps://store.steampowered.com/app/${question.appid}/`
}

export function today () {
  return moment().format('YYYY-MM-DD')
}
