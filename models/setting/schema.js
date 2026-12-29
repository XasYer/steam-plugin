function proxyValue (value) {
  const text = String(value ?? '').trim()
  return /^(?:关闭|清空|删除|无|0)$/.test(text) ? '' : text
}

function toggle (title, key, def, desc) {
  return { title, key, type: 'boolean', def, desc }
}

function proxy (title, key, desc) {
  return { title, key, type: 'string', def: '', input: proxyValue, desc }
}

function count (title, key, def, desc) {
  return { title, key, type: 'number', def, min: 1, input: n => Math.max(1, Number(n) || def), desc }
}

function inRange (min, max, fallback = min) {
  return n => n >= min && n <= max ? Number(n) : fallback
}

// 降价、库存与愿望单订阅共用关闭、需登录、所有人三种权限。
function pushAccess (title, key, action, desc) {
  return {
    title, key, type: 'number', def: 0, desc,
    input: inRange(0, 2),
    component: 'RadioGroup',
    options: [
      { label: '关闭', value: 0 },
      { label: '登录后可' + action, value: 1 },
      { label: '所有人可' + action, value: 2 }
    ]
  }
}

export const cfgSchema = {
  steam: {
    title: 'API 设置',
    cfg: {
      apiKey: {
        title: 'Steam Web API Key',
        key: 'apiKey',
        type: 'array',
        def: [],
        desc: 'Steamworks Web API key',
        component: 'GTags'
      },
      proxy: proxy('网络代理', 'proxy', '用于加速访问，代理和反代均支持逗号分隔多个节点'),
      commonProxy: proxy('通用反代', '通用反代', '使用 {{url}} 代表实际请求地址，如 https://example.com/{{url}}'),
      apiProxy: proxy('API 反代', 'api反代', '替换https://api.steampowered.com为自定义地址'),
      storeProxy: proxy('商店反代', 'store反代', '替换https://store.steampowered.com为自定义地址'),
      communityProxy: proxy('社区反代', '社区反代', '替换https://steamcommunity.com/为自定义地址'),
      timeout: {
        title: '请求超时时间',
        key: '超时',
        type: 'number',
        input: n => n > 0 ? Number(n) : 5,
        min: 0,
        max: 60,
        desc: '请求超时时间,单位秒',
        def: 5
      }
    }
  },
  other: {
    title: '通用设置',
    cfg: {
      renderType: {
        title: '图片渲染方式',
        key: '图片',
        type: 'number',
        def: 1,
        min: 1,
        max: 2,
        input: n => Math.max(1, Number(n) || 2),
        component: 'RadioGroup',
        options: [
          { label: 'Puppeteer', value: 1 },
          { label: 'Canvas', value: 2 }
        ],
        desc: '1 为 Puppeteer，2 为 Canvas。支持双引擎的图片在浏览器截图失败时会自动改用 Canvas'
      },
      renderScale: {
        title: '渲染精度',
        key: '渲染',
        type: 'number',
        min: 50,
        max: 200,
        def: 120,
        input: n => Math.min(200, Math.max(50, Number(n) || 100)),
        desc: '可选值50~200，设置高精度会提高图片的精细度，但因图片较大可能会影响渲染与发送速度'
      },
      hiddenLength: count('最大展示数量', '隐藏', 99, '库存等列表只绘制指定数量的项目，超出部分自动隐藏'),
      steamAvatar: toggle('展示 Steam 头像', '展示头像', true, '显示 Steam 头像，可能包含成人内容'),
      rollGameCount: count('游戏推荐数量', '推荐数量', 3, '从库存随机抽取的游戏数量'),
      statsCount: count('统计数据数量', '统计数量', 10, '每张群统计榜单最多展示的条目数'),
      inventoryMode: {
        title: '库存图片模板',
        key: '库存模式',
        type: 'number',
        def: 1,
        min: 1,
        max: 2,
        input: inRange(1, 2),
        component: 'RadioGroup',
        options: [
          { label: '封面墙', value: 1 },
          { label: '纯封面拼贴', value: 2 }
        ],
        desc: '1 为封面墙，按展示数量自动选列。2 为按游玩时长排版的纯封面拼贴。每行最多 6 列'
      },
      log: toggle('日志输出', '日志', true, '是否输出日志'),
      priority: {
        title: '插件优先级',
        key: '优先级',
        type: 'number',
        def: 5,
        input: n => Number(n) || 5,
        desc: '数值越小优先级越高, 可以为负数, 重启后生效'
      },
      requireHashTag: toggle('必须携带#', '指令匹配', false, '是否必须携带#指令才能触发对应功能, 重启后生效'),
      watchFile: toggle('监听文件变化', '监听文件', true, '如果不监听文件变化则每次改动和设置都需要重启后才会生效'),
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
      infoGif: toggle('状态名片动图', '状态gif', false, '开启后使用 Canvas 和系统 FFmpeg 合成 GIF，关闭或合成失败时发送静态名片'),
      frameRate: {
        title: 'GIF 帧率',
        key: 'gif帧率',
        type: 'number',
        def: 20,
        min: 1,
        max: 50,
        input: n => Math.min(50, Math.max(1, Math.round(Number(n) || 20))),
        desc: '每秒显示的帧数，范围为 1 到 50'
      },
      videoLimit: count('GIF 时长', 'gif长度', 3, '状态名片动图的时长，单位为秒')
    }
  },
  push: {
    title: '推送设置',
    cfg: {
      enable: toggle('游玩推送总开关', '推送', true, '是否开启推送功能'),
      playStart: toggle('游戏开始推送', '开始', true, '是否推送开始游戏'),
      playEnd: toggle('游戏结束推送', '结束', true, '是否推送结束游戏'),
      stateChange: toggle('状态改变推送总开关', '状态推送', true, '是否推送游戏状态改变'),
      stateOnline: toggle('上线推送', '上线', true, '是否推送上线'),
      stateOffline: toggle('下线推送', '下线', true, '是否推送下线'),
      pushDebounce: toggle('推送防抖', '推送防抖', true, '连续确认退出游戏、下线后再统计和推送。短暂掉线后恢复原状态不重复推送'),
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
      pushFluctuation: toggle('异常抖动检测', '抖动检测', true, '30 分钟内同一游戏与离线切换 3 次后，该账号双向至少确认 3 次，稳定 15 分钟后恢复'),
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
      defaultPush: toggle('默认开启推送', '默认推送', true, '是否默认开启推送, 绑定steamId后自动开启游玩推送和状态'),
      pushAfterLeave: toggle('退群推送', '退群推送', false, '是否继续推送已退群用户的动态'),
      cleanAfterLeave: toggle('退群清理', '退群清理', true, '仅在退群推送关闭时生效。获取群昵称失败即视为退群，自动清理该用户在本群的推送记录'),
      time: {
        title: '推送间隔',
        key: '推送间隔',
        def: 5,
        min: 1,
        type: 'string',
        desc: '游玩和状态推送间隔 可以是cron 也可以是数字 单位分钟'
      },
      familyInventotyAdd: toggle('家庭库存增加推送', '家庭库存推送', false, '是否推送家庭库存增加,需要先扫码登录 不能批量查询'),
      familyInventotyTime: {
        title: '家庭库存推送间隔',
        key: '家庭库存间隔',
        type: 'string',
        def: '0 0 12 * * ?',
        desc: '家庭库存推送时间间隔 可以是cron 也可以是数字 单位分钟'
      },
      priceChange: pushAccess('游戏降价推送', '降价推送', '添加', '0 关闭，1 仅登录用户可添加，2 所有人可添加'),
      priceChangeType: {
        title: '游戏降价推送模式',
        key: '降价推送模式',
        type: 'number',
        def: 1,
        desc: '降价推送模式 1: 仅降价期间第一次查询推送 2: 每次检查都推送',
        input: inRange(1, 2),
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
        desc: '降价推送间隔，可填 Cron 表达式或分钟数'
      },
      userInventoryChange: pushAccess('库存变化推送', '库存推送', '开启', '0 关闭，1 仅登录用户可开启，2 所有人可开启。不支持批量查询'),
      userInventoryTime: {
        title: '库存推送间隔',
        key: '库存间隔',
        type: 'string',
        def: '0 0 12 * * ?',
        desc: '库存推送时间间隔 可以是cron 也可以是数字 单位分钟'
      },
      userWishlistChange: pushAccess('愿望单变化推送', '愿望单推送', '开启', '0 关闭，1 仅登录用户可开启，2 所有人可开启。不支持批量查询'),
      userWishlistTime: {
        title: '愿望单推送间隔',
        key: '愿望单间隔',
        type: 'string',
        def: '0 0 12 * * ?',
        desc: '愿望单推送时间间隔 可以是cron 也可以是数字 单位分钟'
      },
      pushApi: {
        title: '推送接口',
        key: '推送api',
        type: 'number',
        def: 2,
        min: 1,
        max: 4,
        input: inRange(1, 4, 2),
        component: 'RadioGroup',
        options: [
          { label: '需要access_token', value: 1 },
          { label: '默认 可能会出现429', value: 2 },
          { label: '需要请求两个接口', value: 3 },
          { label: '随机', value: 4 }
        ],
        desc: '接口选项详见 default_config/push.yaml'
      },
      randomBot: toggle('随机推送Bot', '随机Bot', false, '有多个Bot在同一群群时随机选择一个在线的Bot推送状态 (仅限TRSS)'),
      statusFilterGroup: toggle('统计过滤黑白名单', '统计过滤群', true, '群统计是否过滤掉黑名单群和白名单群 关闭则每次都会获取所有群的状态'),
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
      setAll: toggle('全部设置', '全部', false, '一键 开启/关闭 全部设置项')
    }
  }
}
