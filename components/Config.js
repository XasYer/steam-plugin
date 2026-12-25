import YAML from 'yaml'
import fs from 'node:fs'
import { logger } from '#lib'
import { task } from '#models'
import Version from './Version.js'
import YamlReader from './YamlReader.js'
import { basename, dirname } from 'path'

const chokidar = await import('chokidar')

class Config {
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
      delete this.config[key]
      logger.mark(`[${Version.pluginName}][修改配置文件][${type}][${name}]`)
      if (key === 'config.push') {
        task.startTask()
      }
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
   *  whiteGroupList: string[],
   *  communityDealTime: number|string,
   *  communityReportTime: number|string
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
   *  countryCode: string,
   *  itadApiKey: string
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
    return this.getYaml('default_config', name)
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
  }
}
export default new Config()
