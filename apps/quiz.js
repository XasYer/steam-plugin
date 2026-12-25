import { App, Config, Render } from '#components'
import { db, group, quiz, utils } from '#models'
import { segment } from '#lib'

// 每群同时保留一道题，避免并发作答或超时重复结算。
const rounds = new Map()

const appInfo = {
  id: 'quiz',
  name: '猜游戏'
}

const rule = {
  start: {
    reg: App.getReg('猜(游戏|截图|差评|价格|在线人数|群友游戏)'),
    cfg: {
      group: true
    },
    fnc: async e => {
      const key = String(e.group_id)
      if (rounds.has(key)) {
        return '本群已有题目啦，使用 #steam答题 答案 或 #steam猜题结束~'
      }
      const round = { loading: true, starter: String(e.user_id) }
      rounds.set(key, round)
      try {
        const mode = quiz.modes[rule.start.reg.exec(e.msg)[1]]
        const question = await quiz.createQuestion(mode, e)
        if (!question) {
          rounds.delete(key)
          return '暂时没有找到合适的题目，稍后再试吧~'
        }
        Object.assign(round, { loading: false, question, guesses: new Map(), hinted: false })
        round.timer = setTimeout(async () => {
          if (rounds.get(key) !== round || round.won) return
          rounds.delete(key)
          await utils.bot.sendGroupMsg(e.self_id, key, `答题时间到！答案是 ${quiz.reveal(question)}`)
        }, 180000)
        round.timer.unref?.()
        const text = `${question.clue}\n3 分钟内使用 #steam答题 答案，每人最多 3 次；#steam猜题提示 查看提示`
        return question.image ? [segment.image(question.image), text] : text
      } catch (error) {
        rounds.delete(key)
        throw error
      }
    }
  },
  answer: {
    reg: App.getReg('答题\\s+(.+)'),
    cfg: {
      group: true,
      apiKey: false
    },
    fnc: async e => {
      const key = String(e.group_id)
      const round = rounds.get(key)
      if (!round || round.loading) {
        return '当前没有可回答的题目哦~'
      }
      const userId = String(e.user_id)
      const count = round.guesses.get(userId) || 0
      if (count >= 3) {
        return '本题的 3 次机会已经用完啦~'
      }
      round.guesses.set(userId, count + 1)
      const value = rule.answer.reg.exec(e.msg)[1]
      if (!quiz.matchesAnswer(round.question, value)) {
        return `答错啦，还剩 ${2 - count} 次机会~`
      }
      if (round.won) {
        return '本题已经有人答对啦~'
      }
      round.won = true
      clearTimeout(round.timer)
      try {
        const points = round.hinted ? 1 : 2
        await db.quiz.addScore(key, quiz.today(), userId, points)
        if (rounds.get(key) === round) rounds.delete(key)
        return `答对啦！获得 ${points} 分~\n${quiz.reveal(round.question)}`
      } catch (error) {
        rounds.delete(key)
        throw error
      }
    }
  },
  hint: {
    reg: App.getReg('猜题提示'),
    cfg: {
      group: true,
      apiKey: false
    },
    fnc: async e => {
      const round = rounds.get(String(e.group_id))
      if (!round || round.loading) {
        return '当前没有进行中的题目哦~'
      }
      round.hinted = true
      const { question } = round
      if (question.mode === 'players') {
        return `提示：约 ${Math.round(question.answer / 1000) * 1000} 人（取整）`
      }
      if (question.mode === 'price') {
        const rounded = Math.round(question.answer / 1000) * 10
        return rounded > 0 ? `提示：约 ${rounded}（以十为单位取整）` : '提示：价格在 10 以内'
      }
      const firstChar = question.answers?.[0] ? [...question.answers[0]][0] : '未知'
      return `提示：${question.detail || '游戏类型未知'}，名称开头：${firstChar}`
    }
  },
  end: {
    reg: App.getReg('猜题结束'),
    cfg: {
      group: true,
      apiKey: false
    },
    fnc: async e => {
      const key = String(e.group_id)
      const round = rounds.get(key)
      if (!round || round.loading) {
        return '当前没有进行中的题目哦~'
      }
      if (round.starter !== String(e.user_id) && !group.canManage(e)) {
        return '只有出题者或群管理员才能结束题目哦~'
      }
      if (round.won) {
        return '正在结算本题哦~'
      }
      clearTimeout(round.timer)
      rounds.delete(key)
      return `本题已结束，答案是 ${quiz.reveal(round.question)}`
    }
  },
  rank: {
    reg: App.getReg('(?:猜题|答题)排行榜?'),
    cfg: {
      group: true,
      apiKey: false
    },
    fnc: async e => {
      const limit = Math.max(1, Number(Config.other.statsCount) || 10)
      const scores = await db.quiz.getScores(e.group_id, quiz.today(), limit)
      if (!scores.length) {
        return '今日还没有答题积分哦~'
      }
      const top = scores[0].points || 1
      const items = await Promise.all(scores.map(async (score, index) => ({
        rank: String(index + 1).padStart(2, '0'),
        name: await utils.bot.getUserName(e.self_id, score.userId, e.group_id) || score.userId,
        detail: `答对 ${score.wins} 题`,
        value: `${score.points} 分`,
        percent: Math.round(score.points / top * 100),
        image: await utils.bot.getUserAvatar(e.self_id, score.userId, e.group_id),
        isAvatar: true
      })))
      return Render.render('report/index', {
        title: 'Steam 今日答题排行',
        badge: `${scores.length} 人上榜`,
        summary: `统计日期：${quiz.today()}`,
        note: '无提示 2 分 · 使用提示 1 分',
        sections: [{
          layout: 'rows',
          items
        }]
      })
    }
  }
}

export const app = new App(appInfo, rule).create()
