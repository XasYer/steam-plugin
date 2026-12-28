import _ from 'lodash'

function proxyValue (value) {
  const text = String(value ?? '').trim()
  return /^(?:关闭|清空|删除|无|0)$/.test(text) ? '' : text
}

export const cfgSchema = {
  steam: {
    title: 'API设置',
    cfg: {
      apiKey: {
        title: 'Steam Web API Key',
        key: 'apiKey',
        type: 'array',
        def: [],
        desc: 'Steamworks Web API key',
        component: 'GTags'
      },
      proxy: {
        title: 'proxy代理',
        key: 'proxy',
        type: 'string',
        def: '',
        input: proxyValue,
        desc: '用于加速访问，代理和反代均支持逗号分隔多个节点'
      },
      commonProxy: {
        title: '通用反代',
        key: '通用反代',
        type: 'string',
        def: '',
        input: proxyValue,
        desc: '通用反代 比如填写: https://example.com/{{url}} 则会替换 {{url}} 为实际请求的url'
      },
      apiProxy: {
        title: 'api反代',
        key: 'api反代',
        type: 'string',
        def: '',
        input: proxyValue,
        desc: '替换https://api.steampowered.com为自定义地址'
      },
      storeProxy: {
        title: 'store反代',
        key: 'store反代',
        type: 'string',
        def: '',
        input: proxyValue,
        desc: '替换https://store.steampowered.com为自定义地址'
      },
      communityProxy: {
        title: '社区反代',
        key: '社区反代',
        type: 'string',
        def: '',
        input: proxyValue,
        desc: '替换https://steamcommunity.com/为自定义地址'
      },
      timeout: {
        title: '请求超时时间',
        key: '超时',
        type: 'number',
        input: (n) => {
          if (n > 0) {
            return n * 1
          } else {
            return 5
          }
        },
        min: 0,
        max: 60,
        desc: '请求超时时间,单位秒',
        def: 5
      }
    }
  },
  other: {
    title: '其他设置',
    cfg: {
      renderType: {
        title: '渲染图片方式',
        key: '图片',
        type: 'number',
        def: 1,
        min: 1,
        max: 2,
        input: (n) => Math.max(1, n * 1 || 2),
        component: 'RadioGroup',
        options: [
          { label: 'puppeteer', value: 1 },
          { label: 'canvas', value: 2 }
        ],
        desc: '搜索、游戏详情、库存、愿望单、群友查询和推送图片使用的渲染器，1 为 Puppeteer，2 为 Canvas'
      },
      renderScale: {
        title: '渲染精度',
        key: '渲染',
        type: 'number',
        min: 50,
        max: 200,
        def: 120,
        input: (n) => Math.min(200, Math.max(50, (n * 1 || 100))),
        desc: '可选值50~200，设置高精度会提高图片的精细度，但因图片较大可能会影响渲染与发送速度'
      },
      hiddenLength: {
        title: '隐藏长度',
        key: '隐藏',
        type: 'number',
        min: 1,
        def: 99,
        input: (n) => Math.max(1, n * 1 || 99),
        desc: '比如库存等超过设置的长度后会隐藏剩余的游戏, 避免太多而导致截图失败'
      },
      steamAvatar: {
        title: '展示steam头像',
        key: '展示头像',
        type: 'boolean',
        def: true,
        desc: '是否展示steam头像, 可能会有18+头像'
      },
      rollGameCount: {
        title: '游戏推荐数量',
        key: '推荐数量',
        type: 'number',
        min: 1,
        def: 3,
        input: (n) => Math.max(1, n * 1 || 3),
        desc: 'roll游戏推荐的游戏数量'
      },
      statsCount: {
        title: '统计数据数量',
        key: '统计数量',
        type: 'number',
        min: 1,
        def: 10,
        input: (n) => Math.max(1, n * 1 || 10),
        desc: '群统计数据数量 (由steam-plugin统计)'
      },
      inventoryMode: {
        title: 'steam库存发送模版',
        key: '库存模式',
        type: 'number',
        def: 1,
        min: 1,
        max: 2,
        input: (n) => {
          if (n >= 1 && n <= 2) {
            return n * 1
          } else {
            return 1
          }
        },
        component: 'RadioGroup',
        options: [
          { label: '封面墙', value: 1 },
          { label: '纯封面拼贴', value: 2 }
        ],
        desc: '1 为封面墙，按展示数量自动选列。2 为按游玩时长排版的纯封面拼贴。每行最多 6 列'
      },
      log: {
        title: '日志输出',
        key: '日志',
        type: 'boolean',
        def: true,
        desc: '是否输出日志'
      },
      priority: {
        title: '插件优先级',
        key: '优先级',
        type: 'number',
        def: 5,
        input: (n) => Number(n) || 5,
        desc: '数值越小优先级越高, 可以为负数, 重启后生效'
      },
      requireHashTag: {
        title: '必须携带#',
        key: '指令匹配',
        type: 'boolean',
        def: false,
        desc: '是否必须携带#指令才能触发对应功能, 重启后生效'
      },
      watchFile: {
        title: '监听文件变化',
        key: '监听文件',
        type: 'boolean',
        def: true,
        desc: '如果不监听文件变化则每次改动和设置都需要重启后才会生效'
      },
      countryCode: {
        title: '地区代码',
        key: '地区代码',
        type: 'string',
        def: 'CN',
        desc: '设置默认地区代码,有些游戏有锁区,影响搜索,排行榜,价格格式等,常用:CN中国 US美国'
      }
    }
  },
  gif: {
    title: '状态名片 GIF',
    cfg: {
      infoGif: {
        title: '状态名片动图',
        key: '状态gif',
        type: 'boolean',
        def: false,
        desc: '开启后使用 Canvas 和系统 FFmpeg 合成 GIF，关闭或合成失败时发送静态名片'
      },
      frameRate: {
        title: 'GIF 帧率',
        key: 'gif帧率',
        type: 'number',
        def: 20,
        min: 1,
        max: 50,
        input: (n) => Math.min(50, Math.max(1, Math.round(Number(n) || 20))),
        desc: '每秒显示的帧数，范围为 1 到 50'
      },
      videoLimit: {
        title: 'GIF 时长',
        key: 'gif长度',
        type: 'number',
        def: 3,
        min: 1,
        input: (n) => Math.max(1, n * 1 || 3),
        desc: '状态名片动图的时长，单位为秒'
      }
    }
  },
  push: {
    title: '推送设置',
    cfg: {
      enable: {
        title: '游玩推送总开关',
        key: '推送',
        type: 'boolean',
        def: true,
        desc: '是否开启推送功能'
      },
      playStart: {
        title: '游戏开始推送',
        key: '开始',
        type: 'boolean',
        def: true,
        desc: '是否推送开始游戏'
      },
      playEnd: {
        title: '游戏结束推送',
        key: '结束',
        type: 'boolean',
        def: true,
        desc: '是否推送结束游戏'
      },
      stateChange: {
        title: '状态改变推送总开关',
        key: '状态推送',
        type: 'boolean',
        def: true,
        desc: '是否推送游戏状态改变'
      },
      stateOnline: {
        title: '上线推送',
        key: '上线',
        type: 'boolean',
        def: true,
        desc: '是否推送上线'
      },
      stateOffline: {
        title: '下线推送',
        key: '下线',
        type: 'boolean',
        def: true,
        desc: '是否推送下线'
      },
      pushDebounce: {
        title: '推送防抖',
        key: '推送防抖',
        type: 'boolean',
        def: true,
        desc: '连续确认退出游戏、下线后再统计和推送。短暂掉线后恢复原状态不重复推送'
      },
      pushConfirmCount: {
        title: '防抖确认次数',
        key: '防抖确认次数',
        type: 'number',
        def: 2,
        min: 1,
        precision: 0,
        input: n => {
          const count = Number(n)
          return Number.isSafeInteger(count) && count > 0 ? count : 2
        },
        desc: '含首次检测，默认 2 次。轮询间隔较长时，约 60 秒后批量复查待确认用户'
      },
      pushFluctuation: {
        title: '异常抖动检测',
        key: '抖动检测',
        type: 'boolean',
        def: true,
        desc: '30 分钟内同一游戏与离线切换 3 次后，该账号双向至少确认 3 次，稳定 15 分钟后恢复'
      },
      pushCooldown: {
        title: '推送冷却（分钟）',
        key: '推送冷却',
        type: 'number',
        def: 0,
        min: 0,
        precision: 0,
        input: n => {
          if (String(n).trim() === '开启') return 15
          const minutes = Number(n)
          return Number.isSafeInteger(minutes) && minutes > 0 ? minutes : 0
        },
        desc: '0 关闭，开启建议设为 15 分钟。游玩和上下线分别合并，切换不同游戏立即推送，不影响统计'
      },
      defaultPush: {
        title: '默认开启推送',
        key: '默认推送',
        type: 'boolean',
        def: true,
        desc: '是否默认开启推送, 绑定steamId后自动开启游玩推送和状态'
      },
      pushAfterLeave: {
        title: '退群推送',
        key: '退群推送',
        type: 'boolean',
        def: false,
        desc: '是否继续推送已退群用户的动态'
      },
      cleanAfterLeave: {
        title: '退群清理',
        key: '退群清理',
        type: 'boolean',
        def: true,
        desc: '仅在退群推送关闭时生效。获取群昵称失败即视为退群，自动清理该用户在本群的推送记录'
      },
      time: {
        title: '推送间隔',
        key: '推送间隔',
        def: 5,
        min: 1,
        type: 'string',
        desc: '游玩和状态推送间隔 可以是cron 也可以是数字 单位分钟'
      },
      familyInventotyAdd: {
        title: '家庭库存增加推送',
        key: '家庭库存推送',
        type: 'boolean',
        def: false,
        desc: '是否推送家庭库存增加,需要先扫码登录 不能批量查询'
      },
      familyInventotyTime: {
        title: '家庭库存推送间隔',
        key: '家庭库存间隔',
        type: 'string',
        def: '0 0 12 * * ?',
        desc: '家庭库存推送时间间隔 可以是cron 也可以是数字 单位分钟'
      },
      priceChange: {
        title: '游戏降价推送',
        key: '降价推送',
        type: 'number',
        def: 0,
        desc: '是否开启降价推送 0关闭 1绑定acceseToken可添加 2所有人可添加',
        input: (n) => {
          if (n >= 0 && n <= 2) {
            return n * 1
          } else {
            return 0
          }
        },
        component: 'RadioGroup',
        options: [
          { label: '关闭', value: 0 },
          { label: '绑定acceseToken可添加', value: 1 },
          { label: '所有人可添加', value: 2 }
        ]
      },
      priceChangeType: {
        title: '游戏降价推送模式',
        key: '降价推送模式',
        type: 'number',
        def: 1,
        desc: '降价推送模式 1: 仅降价期间第一次查询推送 2: 每次检查都推送',
        input: (n) => {
          if (n >= 1 && n <= 2) {
            return n * 1
          } else {
            return 1
          }
        },
        component: 'RadioGroup',
        options: [
          { label: '仅降价期间第一次查询推送', value: 1 },
          { label: '每次检查都推送', value: 2 }
        ]
      },
      priceChangeTime: {
        title: '游戏降价推送间隔',
        key: '降价推送间隔',
        type: 'string',
        def: '0 5 12 * * ?',
        desc: '库存推送时间间隔 可以是cron 也可以是数字 单位分钟'
      },
      userInventoryChange: {
        title: '库存变化推送',
        key: '库存推送',
        type: 'number',
        def: 0,
        desc: '是否开启库存推送 0关闭 1绑定acceseToken可开启 2所有人可开启 不能批量查询',
        input: (n) => {
          if (n >= 0 && n <= 2) {
            return n * 1
          } else {
            return 0
          }
        },
        component: 'RadioGroup',
        options: [
          { label: '关闭', value: 0 },
          { label: '绑定acceseToken可开启', value: 1 },
          { label: '所有人可开启', value: 2 }
        ]
      },
      userInventoryTime: {
        title: '库存推送间隔',
        key: '库存间隔',
        type: 'string',
        def: '0 0 12 * * ?',
        desc: '库存推送时间间隔 可以是cron 也可以是数字 单位分钟'
      },
      userWishlistChange: {
        title: '愿望单变化推送',
        key: '愿望单推送',
        type: 'number',
        def: 0,
        desc: '是否开启愿望单推送 0关闭 1绑定acceseToken可开启 2所有人可开启 不能批量查询',
        input: (n) => {
          if (n >= 0 && n <= 2) {
            return n * 1
          } else {
            return 0
          }
        },
        component: 'RadioGroup',
        options: [
          { label: '关闭', value: 0 },
          { label: '绑定acceseToken可开启', value: 1 },
          { label: '所有人可开启', value: 2 }
        ]
      },
      userWishlistTime: {
        title: '愿望单推送间隔',
        key: '愿望单间隔',
        type: 'string',
        def: '0 0 12 * * ?',
        desc: '愿望单推送时间间隔 可以是cron 也可以是数字 单位分钟'
      },
      pushApi: {
        title: '推送请求api',
        key: '推送api',
        type: 'number',
        def: 2,
        min: 1,
        max: 4,
        input: (n) => {
          if (n >= 1 && n <= 4) {
            return n * 1
          } else {
            return 2
          }
        },
        component: 'RadioGroup',
        options: [
          { label: '需要access_token', value: 1 },
          { label: '默认 可能会出现429', value: 2 },
          { label: '需要请求两个接口', value: 3 },
          { label: '随机', value: 4 }
        ],
        desc: '推送消息的api 请查看default_config/push.yaml的注释'
      },
      randomBot: {
        title: '随机推送Bot',
        key: '随机Bot',
        type: 'boolean',
        def: false,
        desc: '有多个Bot在同一群群时随机选择一个在线的Bot推送状态 (仅限TRSS)'
      },
      statusFilterGroup: {
        title: '统计过滤黑白名单',
        key: '统计过滤群',
        type: 'boolean',
        def: true,
        desc: '群统计是否过滤掉黑名单群和白名单群 关闭则每次都会获取所有群的状态'
      },
      blackBotList: {
        title: '推送黑名单机器人',
        key: '推送bot黑名单',
        type: 'array',
        def: [],
        desc: '黑名单中的Bot账号不会开启推送',
        component: 'GTags'
      },
      whiteBotList: {
        title: '推送白名单机器人',
        key: '推送bot白名单',
        type: 'array',
        def: [],
        desc: '只推送白名单Bot账号的状态',
        component: 'GTags'
      },
      blackGroupList: {
        title: '推送黑名单群',
        key: '推送黑名单',
        type: 'array',
        def: [],
        desc: '不推送黑名单群的状态'
      },
      whiteGroupList: {
        title: '推送白名单群',
        key: '推送白名单',
        type: 'array',
        def: [],
        desc: '只推送白名单群的状态'
      }
    }
  },
  setAll: {
    title: '一键操作',
    cfg: {
      setAll: {
        title: '全部设置',
        key: '全部',
        type: 'boolean',
        def: false,
        desc: '一键 开启/关闭 全部设置项'
      }
    }
  }
}

export function getCfgSchemaMap () {
  const ret = {}
  _.forEach(cfgSchema, (cfgGroup, fileName) => {
    _.forEach(cfgGroup.cfg, (cfgItem, cfgKey) => {
      cfgItem.cfgKey = cfgKey
      cfgItem.fileName = fileName
      ret[cfgItem.key] = cfgItem
    })
  })
  return ret
}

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

export function getGuobasChemas () {
  const ret = []
  _.forEach(cfgSchema, (cfgGroup, fileName) => {
    if (fileName === 'setAll') {
      return
    }
    const item = []
    item.push({
      label: cfgGroup.title,
      component: 'SOFT_GROUP_BEGIN'
    })
    _.forEach(cfgGroup.cfg, (cfgItem, cfgKey) => {
      item.push({
        field: `${fileName}.${cfgKey}`,
        label: cfgItem.title,
        bottomHelpMessage: cfgItem.desc,
        component: getComponent(cfgItem.type, cfgItem.component),
        componentProps: {
          ...cfgItem,
          ...(cfgGroup.dlc && cfgItem.component === 'Input' ? { type: cfgItem.sensitive ? 'password' : 'text' } : {}),
          ...(cfgGroup.dlc && cfgItem.options ? { options: cfgItem.options.map(value => ({ label: String(value), value })) } : {}),
          input: undefined
        }
      })
    })
    ret.push(...item)
  })
  return ret
}

function getComponent (type, def) {
  const components = {
    string: 'Input',
    boolean: 'Switch',
    number: 'InputNumber',
    array: 'GSelectGroup'
  }
  return def || components[type]
}
