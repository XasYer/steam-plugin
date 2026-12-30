import { help as helpUtil } from '#models'
import { App, Render, Version } from '#components'
import { checkPermission, lookup } from '../components/services/registry.js'

const appInfo = {
  id: 'help',
  name: '帮助'
}

const rule = {
  help: {
    reg: App.getReg('(插件|plugin)?(帮助|菜单|help)'),
    fnc: async e => {
      const helpGroup = []

      // 同一张帮助页每种权限只查一次。查询不申请任何个人凭据。
      const permissions = new Map()
      const canAuthorize = !!lookup('credential.steam')
      const allowed = async name => {
        if (!permissions.has(name)) permissions.set(name, await checkPermission(name, e.user_id))
        return permissions.get(name).allowed
      }
      for (const group of helpUtil.helpList) {
        if (group.enabled && !group.enabled()) continue
        if (group.auth === 'master' && !e.isMaster) continue
        if (group.auth === 'accessToken' && (!canAuthorize || !await allowed('login'))) continue
        const list = []
        for (const item of group.list) {
          if (!helpUtil.available(item) || !App.hasPermission(e, item.permission)) continue
          if (item.require && !await allowed(item.require)) continue
          if (item.accessToken && (!canAuthorize || !await allowed('login'))) continue
          const { title, desc, summary } = item
          list.push({ title, desc, summary })
        }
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
    currentVersion: Version.pluginVersion
  })
  return await e.reply(img)
}

export const app = new App(appInfo, rule).create()
