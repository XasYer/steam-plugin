import _ from 'lodash'

// 扩展的指令设置、锅巴和配置文件共用相同的类型及范围校验。
export function dlcSetting (item) {
  const { def, options, sensitive = false } = item
  const type = Array.isArray(def) ? 'array' : typeof def
  const entry = { ...item, title: item.title || item.key, type }
  if (sensitive && (def !== '' || options)) throw new Error('敏感设置必须使用空字符串默认值')
  if (options) {
    if (!['number', 'string'].includes(type) || !Array.isArray(options) || !options.length ||
      options.some(value => typeof value !== type) || !options.includes(def)) throw new Error('枚举选项和默认值不匹配')
    entry.component = 'Select'
    entry.desc = [entry.desc, '可选 ' + options.join('、')].filter(Boolean).join(' · ')
  } else if (type === 'array' || type === 'object') {
    entry.component = 'Input'
    entry.desc = [entry.desc, '使用 JSON ' + (type === 'array' ? '数组' : '对象')].filter(Boolean).join(' · ')
  } else if (sensitive) {
    entry.component = 'Input'
  }
  return entry
}

function isJson (value, depth = 0) {
  if (depth > 30) return false
  if (value === null || ['string', 'boolean'].includes(typeof value) || Number.isFinite(value)) return true
  if (!Array.isArray(value) && !_.isPlainObject(value)) return false
  return Object.entries(value).every(([k, v]) => !['__proto__', 'constructor', 'prototype'].includes(k) && isJson(v, depth + 1))
}

export function parseDlcValue (item, value) {
  if (item.type === 'array' || item.type === 'object') {
    if (typeof value === 'string') {
      try { value = JSON.parse(value) } catch { return }
    }
    if (item.type === 'array' ? !Array.isArray(value) : !_.isPlainObject(value)) return
    if (isJson(value)) return _.cloneDeep(value)
    return
  }
  if (item.type === 'boolean') {
    if (value === true || value === '开启') return true
    if (value === false || value === '关闭') return false
  } else if (item.type === 'number') {
    if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return
    const n = Number(value)
    if (item.options && !item.options.includes(n)) return
    if (Number.isFinite(n) && !(n < item.min || n > item.max) && (!item.integer || Number.isInteger(n))) return n
  } else if (item.type === 'string' && typeof value === 'string') {
    const text = item.sensitive ? value : value.trim()
    if (!item.options || item.options.includes(text)) return text
  }
}
