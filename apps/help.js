import { help as helpUtil, db } from '#models'
import { App, Render, Version } from '#components'

const appInfo = {
  id: 'help',
  name: '帮助'
}

const rule = {
  help: {
    reg: App.getReg('(插件|plugin)?(帮助|菜单|help)'),
    fnc: async e => {
      const helpGroup = []

      // 帮助页只展示当前绑定账号有登录记录的功能，不主动刷新令牌。
      const steamId = await db.user.getBind(e.user_id)
      const hasToken = steamId && await db.token.hasLogin(e.user_id, steamId)
      for (const group of helpUtil.helpList) {
        if (group.enabled && !group.enabled()) continue
        if (group.auth === 'master' && !e.isMaster) continue
        if (group.auth === 'accessToken' && !hasToken) continue
        const list = group.list.filter(item => helpUtil.available(item) && App.hasPermission(e, item.permission))
          .map(({ title, desc }) => ({ title, desc }))
        if (list.length) helpGroup.push({ group: group.group, icon: group.icon, note: group.note, list })
      }
      return Render.render('help/index', { helpGroup })
    }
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
