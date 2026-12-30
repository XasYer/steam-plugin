import { describe, restore } from './registry.js'

const guide = '使用 #steam服务列表 [名称] 查看下一级，#steam服务详情 名称 查看实现和拦截顺序'

function label (row) {
  if (row.locked) return '受保护'
  if (row.restored) return '已恢复原实现'
  if (row.layers.length) return '增强 ' + row.layers.length + ' 项'
  return row.owner === 'core' ? '内置' : row.owner
}

function list (rows, prefix) {
  const start = prefix ? prefix.length + 1 : 0
  const items = new Map()
  for (const row of rows) {
    if (row.kind === 'group') continue
    const name = row.name.slice(start).split('.')[0]
    const path = name ? row.name.slice(0, start + name.length) : prefix
    const item = items.get(path) || { count: 0 }
    if (path === row.name) item.entry = row
    else item.count++
    items.set(path, item)
  }
  const lines = [...items].map(([path, item]) => [
    path, item.entry && label(item.entry), item.count && item.count + ' 个子项'
  ].filter(Boolean).join(' · '))
  return [...lines, guide].join('\n')
}

// 只输出名称、来源和聚合耗时，不存储调用参数、返回值或错误原文。
export function manageServices (action, name = '') {
  if (action === '恢复' || action === '启用') {
    if (!restore(name, action === '启用')) return '请指定可拦截的单个服务或指令'
    return name + (action === '恢复' ? ' 已临时恢复原实现，使用 #steam服务启用 ' + name + ' 重新应用增强' : ' 已重新应用增强')
  }
  const rows = describe(name)
  if (!rows.length) return '没有找到该服务\n' + guide
  if (action === '列表') return list(rows, name)
  if (action === '状态') {
    const targets = rows.filter(item => item.kind !== 'group')
    const changed = targets.filter(item => item.layers.length || item.restored)
    const lines = changed.slice(0, 30).map(row => row.name + ' · ' + label(row))
    if (changed.length > lines.length) lines.push('可追加名称缩小范围')
    return [`共 ${targets.length} 项，有增强或已恢复 ${changed.length} 项`, ...lines].join('\n')
  }
  const row = rows.find(item => item.name === name)
  if (!row || row.kind === 'group') return list(rows, name)
  const { calls, errors, total } = row
  return [
    [row.name, row.owner, label(row), row.sync && '同步'].filter(Boolean).join(' · '),
    `调用 ${calls} 次，失败 ${errors} 次，平均 ${(total / (calls || 1)).toFixed(1)} ms`,
    ...row.layers.map(layer => `${layer.priority} · ${layer.owner} · ${layer.type}`)
  ].join('\n')
}
