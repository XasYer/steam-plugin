import { isDeepStrictEqual } from 'node:util'
import YAML from 'yaml'
import fs from 'node:fs'
import { logger } from '#lib'
import { setting, task } from '#models'
import Version from './Version.js'
import YamlReader from './YamlReader.js'
import { basename, dirname } from 'path'

const chokidar = await import('chokidar')

class Config {
  dlcDefaults = new Map()
  dlcListeners = new Map()

  constructor () {
    this.initCfg()
    if (!this.other.watchFile) return
    this.watcher = new chokidar.FSWatcher({
      persistent: true,
      ignoreInitial: true,
      usePolling: true
    })
    for (const file of this.files) this.watch(`${Version.pluginPath}/config/config/${file}`)
    this.watcher.on('change', path => {
      const name = basename(path).replace('.yaml', '')
      const type = basename(dirname(path))
      const key = `${type}.${name}`
      if (this.dlcListeners.has(name)) {
        // 编辑器写入一半或 YAML 有误时保留旧值，避免误启用默认开启的 DLC。
        try {
          const values = YAML.parse(fs.readFileSync(path, 'utf8'), { prettyErrors: false })
          if (!values || typeof values !== 'object' || Array.isArray(values)) throw new Error('配置应为键值对')
          // 指令和面板写入后已主动刷新，忽略文件监听回声，避免重复尝试失败的启动。
          if (isDeepStrictEqual(this.config[key], values)) return
          this.config[key] = values
        } catch (error) {
          logger.warn(`配置文件 ${name}.yaml 无效，继续使用原配置`, error.message)
          return
        }
      } else {
        delete this.config[key]
      }
      logger.mark?.(`[${Version.pluginName}][修改配置文件][${type}][${name}]`)
      if (key === 'config.push') task.refreshTask()
      this.dlcListeners.get(name)?.()
    })
  }

  /** 先同步配置，再读取 watchFile，避免缓存升级前的配置。 */
  initCfg () {
    const path = `${Version.pluginPath}/config/config`
    const defaults = `${Version.pluginPath}/config/default_config`
    fs.mkdirSync(path, { recursive: true })
    this.files = fs.readdirSync(defaults).filter(file => file.endsWith('.yaml'))
    for (const file of this.files) {
      YamlReader.syncConfig(`${defaults}/${file}`, `${path}/${file}`)
    }
    this.config = {}
  }

  /**
   * 获取steam配置
   * @returns {{
   *  apiKey: string[],
   *  proxy: string,
   *  timeout: number,
   *  commonProxy: string,
   *  apiProxy: string,
   *  storeProxy: string
   *  communityProxy: string,
   * }}
   */
  get steam () {
    return this.getDefOrConfig('steam')
  }

  /**
   * 获取推送配置
   * @returns {{
   *  enable: boolean,
   *  playStart: boolean,
   *  playEnd: boolean,
   *  stateChange: boolean,
   *  stateOnline: boolean,
   *  stateOffline: boolean,
   *  pushDebounce: boolean,
   *  pushConfirmCount: number,
   *  pushFluctuation: boolean,
   *  pushCooldown: number,
   *  familyInventotyAdd: boolean,
   *  familyInventotyTime: number|string
   *  userInventoryChange: number,
   *  userInventoryTime: number|string,
   *  userWishlistChange: number,
   *  userWishlistTime: number|string,
   *  priceChange: number,
   *  priceChangeType: number,
   *  priceChangeTime: number|string,
   *  pushApi: number,
   *  time: number|string,
   *  defaultPush: boolean,
   *  pushAfterLeave: boolean,
   *  cleanAfterLeave: boolean,
   *  randomBot: boolean,
   *  statusFilterGroup: boolean,
   *  blackBotList: string[],
   *  whiteBotList: string[],
   *  blackGroupList: string[],
   *  whiteGroupList: string[]
   * }}
   */
  get push () {
    return this.getDefOrConfig('push')
  }

  /**
   * 获取其他配置
   * @returns {{
   *  renderScale: number,
   *  renderType: number,
   *  inventoryMode: number,
   *  hiddenLength: number,
   *  steamAvatar: boolean,
   *  log: boolean,
   *  rollGameCount: number,
   *  statsCount: number,
   *  priority: number,
   *  requireHashTag: boolean,
   *  watchFile: boolean,
   *  countryCode: string
   * }}
   */
  get other () {
    return this.getDefOrConfig('other')
  }

  /**
   * 获取状态名片 GIF 配置
   * @returns {{
   *   infoGif: boolean,
   *   frameRate: number,
   *   videoLimit: number
   * }}
   */
  get gif () {
    return this.getDefOrConfig('gif')
  }

  /**
   * 获取提示配置
   * @returns {{
   *   repeatTips: string,
   *   loadingTips: string,
   *   noSteamIdTips: string,
   *   noAccessTokenTips: string,
   *   repeatBindTips: string,
   *   noAppidTips: string,
   *   inventoryEmptyTips: string,
   *   recentPlayEmptyTips: string,
   *   wishListEmptyTips: string,
   *   privateUseTips: string,
   *   groupUseTips: string,
   *   pushDisableTips: string,
   *   pushPermissionTips: string
   *   pushChangeTips: string
   *   blackGroupTips: string,
   *   noWhiteGroupTips: string,
   *   makeImageFailedTips: string,
   *   familyInventoryDisabledTips: string,
   * }}
   */
  get tips () {
    return this.getDefOrConfig('tips', true)
  }

  /** 默认配置和用户配置 */
  getDefOrConfig (name, repeatEmpty = false) {
    const def = this.getdefSet(name)
    const config = this.getConfig(name)
    if (repeatEmpty) {
      const res = {}
      for (const key of Object.keys(def)) {
        res[key] = ['boolean', 'number'].includes(typeof def[key])
          ? config[key]
          : config[key] || def[key]
      }
      return res
    } else {
      return { ...def, ...config }
    }
  }

  /** 默认配置 */
  getdefSet (name) {
    return this.dlcDefaults.get(name) || this.getYaml('default_config', name)
  }

  syncDlcTemplate (name, settings, keepUnknown = false) {
    const path = `${Version.pluginPath}/config/config/${name}.yaml`
    const defaults = Object.fromEntries(Object.entries(settings).map(([key, item]) => [key, item.def]))
    const doc = new YAML.Document(defaults)
    for (const { key } of doc.contents.items) {
      const item = settings[key.value]
      key.commentBefore = ' ' + [item.key, item.desc].filter(Boolean).join(' · ')
    }
    YamlReader.syncTemplate(doc.toString(), path, path, { wholeFields: true, keepUnknown })
    this.dlcDefaults.set(name, defaults)
    delete this.config[`config.${name}`]
  }

  registerDlc (name, settings, onChange, keepUnknown) {
    this.syncDlcTemplate(name, settings, keepUnknown)
    this.watch(`${Version.pluginPath}/config/config/${name}.yaml`)
    this.dlcListeners.set(name, onChange)
  }

  // 回退开关时不重复触发当前配置回调。
  writeDlcEnabled (id, enabled) {
    const name = 'dlc_' + id
    if (!this.dlcDefaults.has(name)) throw new Error('DLC 尚未加载')
    new YamlReader(`${Version.pluginPath}/config/config/${name}.yaml`).set('enabled', enabled)
    delete this.config[`config.${name}`]
  }

  unregisterDlc (name) {
    this.watcher?.unwatch(`${Version.pluginPath}/config/config/${name}.yaml`)
    this.dlcDefaults.delete(name)
    this.dlcListeners.delete(name)
    delete this.config[`config.${name}`]
  }

  // 帮助、事件、依赖检查只需要开关，避免每次复制整份对象配置。
  isDlcEnabled (id) {
    const file = 'dlc_' + id
    const defaults = this.dlcDefaults.get(file)
    if (!defaults) return false
    const enabled = this.getConfig(file)?.enabled
    return enabled === undefined ? defaults.enabled : enabled === true || enabled === '开启'
  }

  /**
   * 按目录名读取 DLC 当前配置，与指令的 ctx.config 使用同一套校验。
   * @param {string} id 例如 dlc/greeting/index.js 对应 greeting
   * @returns {object|undefined} 未注册的 DLC 返回 undefined
   */
  getDlcConfig (id) {
    const file = 'dlc_' + id
    const group = setting.cfgSchema[file]
    if (!group?.dlc) return
    const source = this.getDefOrConfig(file)
    const values = {}
    for (const [key, item] of Object.entries(group.cfg)) {
      values[key] = key === 'enabled' ? this.isDlcEnabled(id) : setting.parseDlcValue(item, source[key]) ?? structuredClone(item.def)
    }
    return values
  }

  // 设置页和锅巴按文件分组，扩展之间可以使用相同的字段名。
  getConfigGroups (panel = false) {
    const names = [...this.files.map(file => file.slice(0, -5)), ...this.dlcDefaults.keys()]
    const groups = Object.fromEntries(names.map(name => [name, this.getDefOrConfig(name)]))
    for (const name of this.dlcDefaults.keys()) {
      const values = this.getDlcConfig(name.slice(4))
      for (const [key, item] of Object.entries(setting.cfgSchema[name].cfg)) {
        if (item.sensitive) values[key] = values[key] ? '••••••••' : ''
        if (panel && ['array', 'object'].includes(item.type)) values[key] = JSON.stringify(values[key])
      }
      groups[name] = values
    }
    return groups
  }

  /** 用户配置 */
  getConfig (name) {
    return this.getYaml('config', name)
  }

  /**
   * 获取配置yaml
   * @param {'config'|'default_config'} type
   * @param {String} name 文件名
   */
  getYaml (type, name) {
    const file = `${Version.pluginPath}/config/${type}/${name}.yaml`
    const key = `${type}.${name}`

    if (this.config[key]) return this.config[key]

    try {
      this.config[key] = YAML.parse(
        fs.readFileSync(file, 'utf8')
      )
    } catch (error) {
      this.config[key] = {}
    }

    return this.config[key]
  }

  /** 获取所有配置 */
  getCfg () {
    return {
      ...this.files.map(file => this.getDefOrConfig(file.replace('.yaml', ''))).reduce((obj, item) => {
        return { ...obj, ...item }
      }, {})
    }
  }

  /** 监听配置文件 */
  watch (file) {
    this.watcher?.add(file)
  }

  /**
   * 修改设置
   * @param {String} name 文件名
   * @param {String} key 修改的key值
   * @param {String|Number} value 修改的value值
   * @param {'config'|'default_config'} type 配置文件或默认
   */
  modify (name, key, value, type = 'config') {
    const path = `${Version.pluginPath}/config/${type}/${name}.yaml`
    new YamlReader(path).set(key, value)
    delete this.config[`${type}.${name}`]
    if (type === 'config' && name === 'push') task.refreshTask()
    if (type === 'config') return this.dlcListeners.get(name)?.()
  }
}
export default new Config()
