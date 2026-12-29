import { App, Config, Render } from '#components'
import { api, utils } from '#models'
import { displayLimit } from '../models/layout/grid.js'
import { clientSheet } from '../models/pictures/client.js'

const appInfo = {
  id: 'client',
  name: '客户端操作'
}

const baseReg = '(?:客户端|clinet|c)'

const rule = {
  info: {
    reg: App.getReg(`${baseReg}信息`),
    cfg: {
      tips: true,
      accessToken: true
    },
    fnc: async (e, { accessToken }) => {
      const clients = await api.IClientCommService.GetAllClientLogonInfo(accessToken)
      if (!clients.sessions) {
        return '没有登录Steam客户端'
      }
      const text = clients.sessions.map(i => [
        `instanceid: ${i.client_instanceid}`,
        `os: ${i.os_name}`,
        `name: ${i.machine_name}`
      ].join('\n')).join('\n----------\n')
      return `可用instanceid指定客户端默认为第一个\n${text}`
    }
  },
  appList: {
    reg: App.getReg(`${baseReg}游戏列表(\\d*)`),
    cfg: {
      tips: true,
      accessToken: true
    },
    fnc: async (e, { accessToken }) => {
      const instanceid = rule.appList.reg.exec(e.msg)[1]
      const res = await api.IClientCommService.GetClientAppList(accessToken, instanceid)
      if (!res) {
        return `没有获取到客户端游戏列表${instanceid ? ', 请检查instanceid是否正确' : ''}`
      }
      const groups = [
        { title: '有更新', icon: 'download', games: [] },
        { title: '已安装', icon: 'check', games: [] },
        { title: '未安装', icon: 'box', games: [] }
      ]
      for (const app of res.apps || []) {
        if (app.app_type !== 'game') continue
        const update = +app.target_buildid > 0 && +app.target_buildid !== +app.source_buildid
        groups[app.installed ? (update ? 0 : 1) : 2].games.push(app)
      }
      const limit = displayLimit(Config.other.hiddenLength)
      for (const group of groups) {
        group.count = group.games.length
        group.games = group.games.slice(0, limit)
      }
      const ids = groups.flatMap(g => g.games.map(i => i.appid))
      if (!ids.length) return '游戏列表为空'
      const details = await utils.steam.getGameSchineseInfo(ids)
      for (const group of groups) {
        group.games = group.games.map(game => {
          const item = details[game.appid]
          return {
            ...game, name: item?.name || game.app || '未知游戏',
            image: utils.steam.getHeaderImgUrlByAppid(game.appid, 'apps', item?.header),
            fallback: utils.steam.getHeaderImgUrlByAppid(game.appid)
          }
        })
      }
      const available = res.bytes_available ?? res.client_info?.bytes_available
      return Render.render('common/sheet', { sheet: clientSheet(groups, available) })
    }
  },
  install: {
    reg: App.getReg(`${baseReg}(?:安装|下载)(?:游戏)?\\s*(\\d*)\\s*(\\d*)`),
    cfg: {
      accessToken: true,
      appid: true
    },
    fnc: async (e, { accessToken, appid }) => {
      const instanceid = rule.install.reg.exec(e.msg)[2]
      await api.IClientCommService.InstallClientApp(accessToken, appid, instanceid)
      return '已发送安装请求'
    }
  },
  launch: {
    reg: App.getReg(`${baseReg}(?:启动|打开)(?:游戏)?\\s*(\\d*)\\s*(\\d*)`),
    cfg: {
      accessToken: true,
      appid: true
    },
    fnc: async (e, { accessToken, appid }) => {
      const instanceid = rule.launch.reg.exec(e.msg)[2]
      await api.IClientCommService.LaunchClientApp(accessToken, appid, instanceid)
      return '已发送启动请求'
    }
  },
  uninstall: {
    reg: App.getReg(`${baseReg}(?:卸载|删除)(?:游戏)?\\s*(\\d*)\\s*(\\d*)`),
    cfg: {
      accessToken: true,
      appid: true
    },
    fnc: async (e, { accessToken, appid }) => {
      const instanceid = rule.uninstall.reg.exec(e.msg)[2]
      await api.IClientCommService.UninstallClientApp(accessToken, appid, instanceid)
      return '已发送卸载请求'
    }
  },
  download: {
    reg: App.getReg(`${baseReg}(?:恢复|暂停|停止|继续)(?:下载|更新)?(?:游戏)?\\s*(\\d*)\\s*(\\d*)`),
    cfg: {
      accessToken: true,
      appid: true
    },
    fnc: async (e, { accessToken, appid }) => {
      const instanceid = rule.download.reg.exec(e.msg)[2]
      const download = /(恢复|继续)/.test(e.msg)
      await api.IClientCommService.SetClientAppUpdateState(accessToken, appid, download, instanceid)
      return `已发送${download ? '继续' : '暂停'}下载请求`
    }
  }
}

export const app = new App(appInfo, rule).create()
