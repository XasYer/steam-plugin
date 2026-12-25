import _ from 'lodash'
import { db, help as helpUtil, utils } from '#models'
import { App, Render, Version } from '#components'

const newcomerGuideNodes = [
  [
    '【Steam 插件新手引导】',
    '发送 #steam帮助 可查看完整指令图，以下按场景整理最常用的上手步骤：'
  ].join('\n'),
  [
    '1️⃣ 第一步：绑定 Steam 账号',
    '• 好友码：#steam绑定 你的好友码',
    '• 个人主页链接：#steam绑定 https://steamcommunity.com/id/xxx 或 /profiles/xxx',
    '• 17 位 SteamID：#steam绑定 76561198xxxxxxxxx',
    '• 详细找 ID 和公开隐私方法请发：#steam绑定帮助'
  ].join('\n'),
  [
    '2️⃣ 第二步：个人常用查询（大多支持 @群友）',
    '• #steam状态：生成个人 Steam 状态名片',
    '• #steam库存 / #steam库存图片：查看封面墙或拼贴库',
    '• #steam游戏库体检：分析吃灰率、常玩偏好、成就与估值',
    '• #steam玩什么：从库存里随机挑游戏',
    '• #steam愿望单 / #steam最近游玩 / #steam成就 appid'
  ].join('\n'),
  [
    '3️⃣ 第三步：群友开黑与互动',
    '• #steam共同游戏（可 @群友）：查看共同拥有的游戏',
    '• #steam开黑推荐：优先按当前在线群友推荐联机游戏',
    '• #steam谁有 游戏名 / #steam成就排行 游戏名',
    '• #steam猜游戏（支持猜截图/差评/价格/在线人数/群友游戏）+ #steam答题 答案',
    '• #steam群周报 / #steam群月报：统计群内游玩时长、新增与同时游玩'
  ].join('\n'),
  [
    '4️⃣ 第四步：优惠与推送管理',
    '• #steam喜加一 / #steam史低 游戏名 / #steam共同愿望单优惠',
    '• 群管理订阅：#steam订阅价格 30 游戏名、#steam订阅史低 游戏名',
    '• 群管理开关：#steam开启喜加一推送、#steam开启共同愿望单优惠推送、#steam开启群报告推送',
    '• 个人推送：#steam开启/关闭游玩|状态|库存|愿望单推送',
    '• 主人管理：#steam设置、#steamKey状态、#steam主动推送'
  ].join('\n')
]

const appInfo = {
  id: 'help',
  name: '帮助'
}

const rule = {
  help: {
    reg: App.getReg('(插件|plugin)?(帮助|菜单|help)'),
    fnc: async e => {
      const helpGroup = []

      const tokens = await db.token.getAllByUserId(e.user_id)
      const hasToken = Boolean(tokens?.length)
      _.forEach(helpUtil.helpList, (group) => {
        switch (group.auth) {
          case 'master':
            if (!e.isMaster) {
              return true
            }
            break
          case 'accessToken':
            if (!hasToken) {
              return true
            }
        }

        _.forEach(group.list, (help) => {
          const icon = _.random(1, 350)
          const x = (icon - 1) % 10
          const y = (icon - x - 1) / 10
          help.css = `background-position:-${x * 50}px -${y * 50}px`
        })

        helpGroup.push(group)
      })
      const colCount = hasToken ? 4 : 3
      return await Render.render('help/index', {
        helpGroup,
        colCount,
        scale: 1.3
      })
    }
  },
  guide: {
    reg: App.getReg('(?:(?:新手|功能|使用)(?:引导|指引|指南|教程|说明|入门)|怎么用|如何用|怎么玩|入门)'),
    cfg: {
      apiKey: false
    },
    fnc: async e => utils.bot.replySmart(e, newcomerGuideNodes, { title: 'Steam 插件新手使用指南', forceForward: true })
  }
  // version: {
  //   reg: /^#?steam(插件|plugin)?(版本|version)$/i,
  //   fnc: version
  // }
}

// eslint-disable-next-line no-unused-vars
async function version (e) {
  const img = await Render.render('help/version-info', {
    currentVersion: Version.version,
    changelogs: Version.changelogs,
    scale: 1.2
  })
  return await e.reply(img)
}

export const app = new App(appInfo, rule).create()
