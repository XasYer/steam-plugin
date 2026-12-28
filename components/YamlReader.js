import fs from 'fs'
import { randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import YAML from 'yaml'

function parseConfig (source, file) {
  // 迁移时避免长 ID 被 JS 浮点数舍入。错误信息不输出可能带有 apiKey 的原文。
  // yaml 会在多行注释中保留部分 CR，先统一换行，避免输出时出现重复的 CR。
  const doc = YAML.parseDocument(source.replaceAll('\r\n', '\n'), { intAsBigInt: true, prettyErrors: false })
  if (doc.errors.length) throw new Error(`配置文件 ${file} 解析失败，${doc.errors[0].message}`)
  if (doc.contents && !YAML.isMap(doc.contents)) throw new Error(`配置文件 ${file} 顶层应为键值对`)
  return doc
}

function writeAtomic (filePath, result) {
  // 同目录写完后再替换，避免逐项更新中断导致旧值丢失。
  const target = fs.realpathSync(filePath)
  const temp = `${target}.${randomUUID()}.tmp`
  try {
    fs.writeFileSync(temp, result, { mode: fs.statSync(target).mode, flag: 'wx' })
    fs.renameSync(temp, target)
  } finally {
    fs.rmSync(temp, { force: true })
  }
}

function stringify (doc, source) {
  const result = doc.toString({ lineWidth: 0 })
  return source.match(/\r?\n/)?.[0] === '\r\n' ? result.replaceAll('\n', '\r\n') : result
}

// 沿用新版列表节点，保留列表本身以及对应位置上的注释。列表的长度和内容由用户决定。
function setList (doc, list, values) {
  list.items = values.map((value, index) => {
    const item = list.items[index]
    if (YAML.isScalar(item) && (value === null || typeof value !== 'object')) {
      item.value = value
      return item
    }
    return doc.createNode(value)
  })
}

function mergeValues (doc, map, values) {
  if (!values || typeof values !== 'object' || Array.isArray(values)) return
  // 只遍历新版键，缺少的项沿用默认值，已删除的项不会被带回。
  for (const { key, value: node } of map.items) {
    if (!Object.hasOwn(values, key.value)) continue
    const old = values[key.value]
    if (YAML.isMap(node)) {
      mergeValues(doc, node, old)
    } else if (YAML.isSeq(node)) {
      // 旧版 apiKey 等列表曾使用单个值。
      if (Array.isArray(old)) setList(doc, node, old)
      else if (old !== null && old !== '' && typeof old !== 'object') setList(doc, node, [old])
    } else if (YAML.isScalar(node) && (old === null || typeof old !== 'object')) {
      node.value = old
    }
  }
}

/**
 * YamlReader类提供了对YAML文件的动态读写功能
 */
export default class YamlReader {
  /** 初始化或升级用户配置。注释和顺序以新版为准，即使键名没有变化也要同步。 */
  static syncConfig (defaultPath, filePath) {
    const template = fs.readFileSync(defaultPath, 'utf8')
    return this.syncTemplate(template, filePath, defaultPath)
  }

  // 扩展的模板由设置声明生成，与主配置共用注释、旧值及删除项的合并规则。
  static syncTemplate (template, filePath, defaultPath = filePath, { wholeFields = false, keepUnknown = false } = {}) {
    const doc = parseConfig(template, defaultPath)
    if (!doc.contents) throw new Error(`默认配置文件 ${defaultPath} 为空`)
    if (!fs.existsSync(filePath)) {
      if (defaultPath === filePath) fs.writeFileSync(filePath, template, { flag: 'wx' })
      else fs.copyFileSync(defaultPath, filePath)
      return
    }
    const source = fs.readFileSync(filePath, 'utf8')
    if (source === template) return
    const current = parseConfig(source, filePath)
    const values = current.toJS()
    // DLC 的对象和数组是一个整体，内部字段由扩展管理。
    if (wholeFields) {
      for (const { key } of doc.contents.items) {
        if (values && Object.hasOwn(values, key.value)) doc.set(key.value, doc.createNode(values[key.value]))
      }
      // 新版首次启动通过前，旧版独有字段仍保留在本地 YAML 中。
      if (keepUnknown) {
        for (const [key, value] of Object.entries(values || {})) {
          if (!doc.has(key)) doc.set(key, doc.createNode(value))
        }
      }
    } else {
      mergeValues(doc, doc.contents, values)
    }
    const result = stringify(doc, source)
    if (result === source) return
    // 按运行时的解析方式验证最终文本，允许 1.0 和 1 这样的等价写法。
    if (!isDeepStrictEqual(YAML.parse(result, { prettyErrors: false }), doc.toJSON())) {
      throw new Error(`配置文件 ${filePath} 合并校验失败，已保留原文件`)
    }

    writeAtomic(filePath, result)
  }

  /**
     * 创建一个YamlReader实例。
     * @param {string} filePath - 文件路径
     */
  constructor (filePath) {
    this.filePath = filePath
    this.document = this.parseDocument()
  }

  /**
     * 解析YAML文件并返回Document对象，保留注释。
     * @returns {Document} 包含YAML数据和注释的Document对象
     */
  parseDocument () {
    this.source = fs.readFileSync(this.filePath, 'utf8')
    return parseConfig(this.source, this.filePath)
  }

  /**
   * 修改指定参数的值。
   * @param {string} key - 参数键名
   * @param {any} value - 新的参数值
   */
  set (key, value) {
    const keys = key.split('.')
    const lastKey = keys.pop()
    let current = this.document
    // 遍历嵌套键名，直到找到最后一个键
    for (const key of keys) {
      if (!current.has(key)) {
        current.set(key, new YAML.YAMLMap())
      }
      current = current.get(key)
    }
    // 设置最后一个键的值
    const node = current.get(lastKey, true)
    if (YAML.isSeq(node) && Array.isArray(value)) setList(this.document, node, value)
    else current.set(lastKey, value)
    this.write()
  }

  /**
   * 从YAML文件中删除指定参数。
   * @param {string} key - 要删除的参数键名
   */
  rm (key) {
    const keys = key.split('.')
    const lastKey = keys.pop()
    let current = this.document
    // 遍历嵌套键名，直到找到最后一个键
    for (const key of keys) {
      if (current.has(key)) {
        current = current.get(key)
      } else {
        return // 如果键不存在，直接返回
      }
    }
    // 删除最后一个键
    current.delete(lastKey)
    this.write()
  }

  /**
     * 将更新后的Document对象写入YAML文件中。
     */
  write () {
    writeAtomic(this.filePath, stringify(this.document, this.source))
  }
}
