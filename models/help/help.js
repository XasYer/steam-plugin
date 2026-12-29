export const helpList = [
  {
    group: '账号绑定', icon: 'link', note: '可使用 SteamID 或好友码',
    list: [
      {
        app: 'bind',
        title: '#steam',
        desc: '查看已绑定的 SteamID'
      },
      {
        app: 'info',
        title: '#steam我的好友码',
        desc: '查看自己的好友码'
      },
      {
        app: 'bind',
        title: '#steam绑定',
        desc: '绑定 SteamID 或好友码'
      },
      {
        app: 'bind',
        title: '#steam解除绑定',
        desc: '解除绑定 SteamID 或好友码'
      },
      {
        app: 'QRLogin',
        title: '#steam扫码登录',
        desc: '查看 Steam 扫码登录说明'
      }
    ]
  },
  {
    group: '个人游戏库', icon: 'user', note: '多数指令支持 @群友 或附上 SteamID',
    list: [
      {
        app: 'info',
        title: '#steam状态',
        desc: '查看 Steam 个人状态'
      },
      {
        app: 'rollGame',
        title: '#steam玩什么',
        desc: '从库存随机推荐游戏'
      },
      {
        app: 'inventory',
        title: '#steam库存',
        desc: '查看 Steam 库存'
      },
      {
        app: 'inventory',
        title: '#steam库存图片',
        desc: '按游玩时长拼贴库存海报'
      },
      {
        app: 'inventory',
        title: '#steam最近游玩',
        desc: '查看 Steam 最近游玩'
      },
      {
        app: 'wishlist',
        title: '#steam愿望单',
        desc: '查看 Steam 愿望单'
      },
      {
        app: 'achievement',
        title: '#steam成就',
        desc: '加 AppID 查看个人成就和解锁进度'
      },
      {
        app: 'achievement',
        title: '#steam统计',
        desc: '加 AppID 查看个人游戏统计'
      },
      {
        app: 'push',
        title: '#steam开启游玩推送',
        desc: '开启 Steam 个人游玩推送'
      },
      {
        app: 'push',
        title: '#steam关闭状态推送',
        desc: '可选游玩、状态、库存或愿望单'
      },
      {
        app: 'push',
        title: '#steam开启家庭库存推送',
        desc: '开启 Steam 家庭库存新增推送'
      },
      {
        app: 'push',
        title: '#steam关闭家庭库存推送',
        desc: '关闭 Steam 家庭库存新增推送'
      }
    ]
  },
  {
    group: '登录后可用', icon: 'qr', note: '使用当前绑定账号',
    auth: 'accessToken',
    list: [
      {
        app: 'QRLogin',
        title: '#steam刷新ak',
        desc: '刷新登录令牌'
      },
      {
        app: 'QRLogin',
        title: '#steam我的ak',
        desc: '查看自己的登录令牌'
      },
      {
        app: 'QRLogin',
        title: '#steam删除ak',
        desc: '删除登录令牌'
      },
      {
        app: 'expend',
        title: '#steam消费',
        desc: '查看 Steam 消费总额'
      },
      {
        app: 'inventory',
        title: '#steam家庭库存',
        desc: '查看家庭库存'
      },
      {
        app: 'inventory',
        title: '#steam私密库存',
        desc: '查看私密库存'
      },
      {
        app: 'inventory',
        title: '#steam(添加|删除)私密游戏',
        desc: '添加或删除私密游戏，需 AppID'
      },
      {
        app: 'client',
        title: '#steam客户端信息',
        desc: '查看已登录的 Steam 客户端信息'
      },
      {
        app: 'client',
        title: '#steam客户端游戏列表',
        desc: '查看客户端的游戏列表'
      },
      {
        app: 'client',
        title: '#steam客户端下载',
        desc: '在客户端上下载游戏，需 AppID'
      },
      {
        app: 'client',
        title: '#steam客户端(恢复|暂停)下载',
        desc: '恢复或暂停下载，需 AppID'
      },
      {
        app: 'client',
        title: '#steam客户端卸载',
        desc: '在客户端上卸载游戏，需 AppID'
      },
      {
        app: 'client',
        title: '#steam客户端启动',
        desc: '在客户端上启动游戏，需 AppID'
      },
      {
        app: 'inventory',
        title: '#steam入库',
        desc: '添加免费游戏入库，需 AppID'
      },
      {
        app: 'wishlist',
        title: '#steam添加愿望单',
        desc: '添加游戏到愿望单，需 AppID'
      },
      {
        app: 'wishlist',
        title: '#steam移除愿望单',
        desc: '从愿望单删除游戏，需 AppID'
      },
      {
        app: 'cart',
        title: '#steam查看购物车',
        desc: '查看购物车'
      },
      {
        app: 'cart',
        title: '#steam(添加|删除)购物车',
        desc: '添加或删除购物车项目，需 AppID'
      },
      {
        app: 'cart',
        title: '#steam清空购物车',
        desc: '清空购物车'
      },
      {
        app: 'discounts',
        title: '#steam探索队列',
        desc: '查看探索队列'
      },
      {
        app: 'discounts',
        title: '#steam探索队列跳过',
        desc: '附上 AppID，或使用探索队列全部跳过'
      }
    ]
  },
  {
    group: '群聊与推送', icon: 'group',
    list: [
      {
        app: 'push',
        title: '#steam推送列表',
        desc: '查看本群推送列表'
      },
      {
        app: 'push',
        title: '#steam群友状态',
        desc: '查看已绑定群友的在线状态'
      },
      {
        app: 'stats',
        title: '#steam群统计',
        desc: '查看本群游玩和在线统计'
      },
      {
        app: 'push',
        title: '#steam添加降价推送',
        desc: '添加游戏降价推送，需 AppID'
      },
      {
        app: 'push',
        title: '#steam删除降价推送',
        desc: '移除游戏降价推送，需 AppID'
      },
      {
        app: 'push',
        title: '#steam降价推送列表',
        desc: '查看降价推送列表以及现在的价格'
      }
    ]
  },
  {
    group: '商店与排行榜', icon: 'tag',
    list: [
      {
        app: 'info',
        title: '#steam游戏信息',
        desc: '查看游戏详情，需 AppID'
      },
      {
        app: 'achievement',
        title: '#steam成就统计',
        desc: '加 AppID 查看全球成就解锁率'
      },
      {
        app: 'online',
        title: '#steam在线人数',
        desc: '查看某个游戏的在线人数，需 AppID'
      },
      {
        app: 'search',
        title: '#steam搜索',
        desc: '搜索 Steam 游戏'
      },
      {
        app: 'discounts',
        title: '#steam特惠',
        desc: '查看商店全部四个分区'
      },
      {
        app: 'discounts',
        title: '#steam优惠',
        desc: '只看商店优惠'
      },
      {
        app: 'discounts',
        title: '#steam热销',
        desc: '只看商店热销'
      },
      {
        app: 'discounts',
        title: '#steam新品',
        desc: '只看商店新品'
      },
      {
        app: 'discounts',
        title: '#steam即将推出',
        desc: '只看即将发售的游戏'
      },
      {
        app: 'review',
        title: '#steam评论',
        desc: '查看某个游戏的热门评论，需 AppID'
      },
      {
        app: 'review',
        title: '#steam最新评论',
        desc: '查看某个游戏的最新评论，需 AppID'
      },
      {
        app: 'yearReview',
        title: '#steam年度回顾分享图片',
        desc: '按年份查看年度回顾分享图'
      },
      {
        app: 'charts',
        title: '#steam当前热玩排行',
        desc: '查看 Steam 当前游玩人数排行'
      },
      {
        app: 'charts',
        title: '#steam每日热玩排行',
        desc: '查看 Steam 每日玩家数排行'
      },
      {
        app: 'charts',
        title: '#steam热门新品排行',
        desc: '最近三期新品，可在末尾加 2026-11'
      },
      {
        app: 'charts',
        title: '#steam热销排行',
        desc: '查看 Steam 本周热销排行'
      },
      {
        app: 'charts',
        title: '#steam上周热销排行',
        desc: '查看 Steam 上周热销排行'
      },
      {
        app: 'charts',
        title: '#steam年度畅销排行',
        desc: '查询年度分档，可在末尾加年份'
      },
      {
        app: 'charts',
        title: '#steam年度新品排行',
        desc: '可换成热玩、VR、Deck、控制器、试用版或 DLC'
      }
    ]
  },
  {
    group: '插件管理', icon: 'crown', note: '仅机器人主人可用',
    auth: 'master',
    list: [
      {
        app: 'dlc',
        title: '#steamDLC列表',
        desc: '查看扩展、依赖和管理指令'
      },
      {
        app: 'dlc',
        title: '#steam安装DLC',
        desc: '安装可信的 HTTPS Git 仓库'
      },
      {
        app: 'dlc',
        title: '#steam更新DLC',
        desc: '指定扩展目录名或全部'
      },
      {
        app: 'setting',
        title: '#steam设置',
        desc: '设置 Steam 相关功能'
      },
      {
        app: 'push',
        title: '#steam主动推送',
        desc: '主动触发推送流程'
      },
      {
        app: 'push',
        title: '#steam清除退群用户数据',
        desc: '清理本群已退群用户的推送记录'
      },
      {
        app: 'setting',
        title: '#steam添加推送(黑|白)名单',
        desc: '将群聊加入推送黑白名单'
      },
      {
        app: 'setting',
        title: '#steam删除推送(黑|白)名单',
        desc: '从推送黑白名单移除群聊'
      },
      {
        app: 'setting',
        title: '#steam推送(黑|白)名单列表',
        desc: '查看推送(黑|白)名单列表'
      },
      {
        app: 'setting',
        title: '#steam添加推送bot(黑|白)名单',
        desc: '将机器人加入推送黑白名单'
      },
      {
        app: 'setting',
        title: '#steam删除推送bot(黑|白)名单',
        desc: '从推送黑白名单移除机器人'
      },
      {
        app: 'setting',
        title: '#steam推送bot(黑|白)名单列表',
        desc: '查看推送机器人的黑白名单'
      }
    ]
  }
]
