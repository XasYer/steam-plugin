import { App } from '#components'
import { manageServices } from '../components/services/manage.js'
import { bindDlcManager, dlcIds, dlcStatus, dlcUpdateOrder, installDlc, installDlcPackages, reloadDlc, setDlcEnabled, unloadDlc, updateDlc } from '../components/dlc/index.js'

const gitGuide = '#steam安装DLC HTTPS仓库地址 [目录名]\n#steam安装DLC依赖 目录名\n#steam更新DLC 目录名或全部'
const guide = gitGuide + '\n使用 #steamDLC详情 目录名 查看信息，私聊可用 #steamDLC日志 目录名\n#steam加载DLC、启用DLC、停用DLC、重载DLC、卸载DLC 后接目录名'

function resolveId (target) {
  const ids = dlcIds()
  return ids.find(id => id === target) || ids.find(id => dlcStatus(id).name === target)
}

async function manageGit (e) {
  const [, verb, input] = rule.dlcGit.reg.exec(e.msg)
  const action = verb.toUpperCase()
  const args = input.trim().split(/\s+/).filter(Boolean)
  if (action === '安装DLC依赖') {
    if (args.length !== 1) return gitGuide
    const id = resolveId(args[0])
    if (!id) return '没有找到该 DLC，请使用 #steamDLC列表 查看目录名'
    try {
      const { manager, status } = await installDlcPackages(id)
      if (!manager) return id + ' 无需安装生产依赖'
      return id + ' 依赖安装完成（' + manager + '），' + status
    } catch (error) {
      return id + ' 依赖安装失败，' + error.message
    }
  }
  if (action === '安装DLC') {
    if (!args.length || args.length > 2) return gitGuide
    try {
      const item = await installDlc(...args)
      return '已安装 ' + item.name + ' v' + item.version + '（' + item.id + '），' + item.status
    } catch (error) {
      return '安装失败，' + error.message
    }
  }
  if (action === '更新全部DLC' ? args.length : args.length !== 1) return gitGuide
  const all = action === '更新全部DLC' || args[0] === '全部'
  const ids = all ? dlcUpdateOrder() : [resolveId(args[0])].filter(Boolean)
  if (!ids.length) return all ? '暂无可更新的 DLC' : '没有找到该 DLC，请使用 #steamDLC列表 查看目录名'
  const lines = []
  for (const id of ids) {
    try {
      const item = await updateDlc(id)
      const version = item.version ? ' v' + item.version : ''
      if (item.ahead) lines.push(id + ' 本地领先远端 ' + item.ahead + ' 个提交，无需更新')
      else lines.push(id + (item.changed ? ' 更新完成' + version + '，' + item.status : ' 已是最新版本'))
    } catch (error) {
      lines.push(id + ' 未更新，' + error.message)
    }
  }
  return lines.join('\n')
}

function details (item) {
  const { id, name, version, status, error, author, description, repository, minPluginVersion, requires, stats } = item
  if (!name) return [id, status, error].filter(Boolean).join('\n')
  const dependencies = [...requires].map(([key, min]) => key + ' ≥ ' + min + '（' + dlcStatus(key).status + '）')
  const times = [...stats].map(([key, stat]) => {
    const avg = stat.total / (stat.calls || 1)
    return key + ' ' + stat.calls + ' 次，失败 ' + stat.errors + ' 次，平均 ' + avg.toFixed(1) + ' ms，最高 ' + stat.max.toFixed(1) + ' ms'
  })
  return [
    name + ' v' + version + '（' + id + '）' + status, error, description,
    author && '作者 ' + author, repository,
    '主插件 ≥ ' + minPluginVersion,
    dependencies.length ? '依赖 ' + dependencies.join('、') : '无其他 DLC 依赖',
    item.commands + ' 条指令，' + item.tasks + ' 个任务，' + item.events + ' 个事件',
    item.themePages.length && '开放界面 ' + item.themePages.map(page => 'dlc/' + id + '/' + page).join('、'),
    item.templates.length && '主题优先级 ' + item.templatePriority + '，覆盖 ' + item.templates.join('、'),
    ...times.slice(0, 20)
  ].filter(Boolean).join('\n')
}

async function manage (e) {
  const [, query, action, target] = rule.dlcManage.reg.exec(e.msg)
  if (query === '列表') {
    const lines = dlcIds().map(id => {
      const { name, version, status } = dlcStatus(id)
      return (name ? name + ' v' + version + '（' + id + '）' : id) + ' · ' + status
    })
    return [...(lines.length ? lines : ['暂无 DLC']), guide].join('\n')
  }
  const id = resolveId(target)
  if (!id) return target ? '没有找到该 DLC，请使用 #steamDLC列表 查看目录名' : guide
  const item = dlcStatus(id)
  if (query === '详情') return details(item)
  if (query === '日志') {
    if (e.group_id || e.isGroup) return '请私聊查看 DLC 日志'
    return item.logs?.slice(-10).map(row => new Date(row.time).toLocaleTimeString() + ' ' + row.level + ' ' + row.message).join('\n') || '暂无日志'
  }
  try {
    if (action === '卸载') {
      if (!await unloadDlc(id)) return id + ' 未加载'
      return id + ' 已卸载，保留文件、配置和数据'
    }
    if (action === '加载' || action === '重载') {
      if (action === '加载' && item.name) return id + ' 已加载，可使用 #steam重载DLC ' + id
      await reloadDlc(id)
    } else {
      await setDlcEnabled(id, action === '启用')
    }
    return id + ' ' + action + '完成，' + dlcStatus(id).status
  } catch (error) {
    return id + ' ' + action + '失败，' + error.message
  }
}

const rule = {
  service: {
    reg: App.getReg('服务(列表|详情|状态|恢复|启用)\\s*(\\S*)'),
    cfg: { permission: 'master', apiKey: false },
    fnc: e => {
      const [, action, name] = rule.service.reg.exec(e.msg)
      return manageServices(action, name)
    }
  },
  dlcGit: {
    reg: App.getReg('(安装DLC依赖|安装DLC|更新全部DLC|更新DLC)\\s*(.*)'),
    cfg: { permission: 'master', apiKey: false },
    fnc: manageGit
  },
  dlcManage: {
    reg: App.getReg('(?:DLC(列表|详情|日志)|(加载|卸载|重载|启用|停用)DLC)\\s*(\\S*)'),
    cfg: { permission: 'master', apiKey: false },
    fnc: manage
  }
}

export const app = new App({ id: 'dlc', name: 'DLC管理', cfg: { intercept: false } }, rule).create()
app.prototype.init = function () {
  bindDlcManager(app, this)
}
