export const helpList = [
  {
    group: '需要绑定steamid或好友码后才能使用',
    list: [
      {
        title: '#steam新手引导',
        desc: '折叠转发完整的新手上路与隐私设置指南'
      },
      {
        title: '#steam绑定帮助',
        desc: '查看好友码、主页链接和隐私公开教程'
      },
      {
        title: '#steam',
        desc: '查看已绑定的steamId'
      },
      {
        title: '#steam我的好友码',
        desc: '查看自己的好友码'
      },
      {
        title: '#steam绑定',
        desc: '支持好友码、SteamID 或个人主页链接，#steam绑定帮助 看教程'
      },
      {
        title: '#steam解除绑定',
        desc: '解除绑定steamid或好友码'
      },
      {
        title: '#steam扫码登录',
        desc: 'steamapp扫码绑定access_token'
      }
    ]
  },
  {
    group: '个人相关功能 此功能大部分可at用户或加上steamId使用',
    list: [
      {
        title: '#steam状态',
        desc: '查看steam个人状态'
      },
      {
        title: '#steam玩什么',
        desc: '从自己的游戏库中roll几个游戏玩'
      },
      {
        title: '#steam库存',
        desc: '查看steam库存'
      },
      {
        title: '#steam库存图片',
        desc: '查看steam库存图片版本'
      },
      {
        title: '#steam游戏库体检',
        desc: '查看游戏库吃灰、偏好标签、成就和参考价值'
      },
      {
        title: '#steam最近游玩',
        desc: '查看steam最近游玩'
      },
      {
        title: '#steam愿望单',
        desc: '查看steam愿望单'
      },
      {
        title: '#steam成就',
        desc: '查看某个游戏的成就,需要加上appid'
      },
      {
        title: '#steam统计',
        desc: '查看某个游戏的统计,需要加上appid'
      },
      {
        title: '#steam开启游玩推送',
        desc: '开启steam个人游玩推送'
      },
      {
        title: '#steam关闭状态推送',
        desc: '可选:游玩|状态|库存|愿望单 推送'
      },
      {
        title: '#steam开启家庭库存推送',
        desc: '开启steam家庭库存新增推送'
      },
      {
        title: '#steam关闭家庭库存推送',
        desc: '关闭steam家庭库存新增推送'
      }
    ]
  },
  {
    group: '绑定accessToken可用功能',
    auth: 'accessToken',
    list: [
      {
        title: '#steam刷新ak',
        desc: '刷新access_token'
      },
      {
        title: '#steam我的ak',
        desc: '查看自己的access_token'
      },
      {
        title: '#steam删除ak',
        desc: '删除access_token'
      },
      {
        title: '#steam消费',
        desc: '查看在steam总消费多少'
      },
      {
        title: '#steam家庭库存',
        desc: '查看家庭库存'
      },
      {
        title: '#steam私密库存',
        desc: '查看私密库存'
      },
      {
        title: '#steam(添加|删除)私密游戏',
        desc: '添加或删除私密游戏, 需要appid'
      },
      {
        title: '#steam客户端信息',
        desc: '查看已登录的steam客户端信息'
      },
      {
        title: '#steam客户端游戏列表',
        desc: '查看客户端的游戏列表'
      },
      {
        title: '#steam客户端下载',
        desc: '在客户端上下载游戏, 需要appid'
      },
      {
        title: '#steam客户端(恢复|暂停)下载',
        desc: '恢复或暂停下载, 需要appid'
      },
      {
        title: '#steam客户端卸载',
        desc: '在客户端上卸载游戏, 需要appid'
      },
      {
        title: '#steam客户端启动',
        desc: '在客户端上启动游戏, 需要appid'
      },
      {
        title: '#steam入库',
        desc: '添加免费游戏入库, 需要appid'
      },
      {
        title: '#steam添加愿望单',
        desc: '添加游戏到愿望单, 需要appid'
      },
      {
        title: '#steam移除愿望单',
        desc: '从愿望单删除游戏, 需要appid'
      },
      {
        title: '#steam查看购物车',
        desc: '查看购物车'
      },
      {
        title: '#steam(添加|删除)购物车',
        desc: '添加或删除购物车项目, 需要appid'
      },
      {
        title: '#steam清空购物车',
        desc: '清空购物车'
      },
      {
        title: '#steam探索队列',
        desc: '查看探索队列'
      },
      {
        title: '#steam跳过探索队列',
        desc: '跳过探索队列, 需要appid, 或全部跳过'
      }
    ]
  },
  {
    group: '群聊相关功能',
    list: [
      {
        title: '#steam推送列表',
        desc: '查看本群推送列表'
      },
      {
        title: '#steam群友状态',
        desc: '看看群聊绑定了steamId的成员状态'
      },
      {
        title: '#steam群统计',
        desc: '查看本群的一些统计数据'
      },
      {
        title: '#steam添加降价推送',
        desc: '添加游戏降价推送, 需要appid'
      },
      {
        title: '#steam删除降价推送',
        desc: '移除游戏降价推送, 需要appid'
      },
      {
        title: '#steam降价推送列表',
        desc: '查看降价推送列表以及现在的价格'
      },
      {
        title: '#steam共同游戏',
        desc: '查看群友共同拥有的游戏，可@群友比较'
      },
      {
        title: '#steam开黑推荐',
        desc: '按在线人数推荐群友共同联机游戏'
      },
      {
        title: '#steam谁有 游戏名',
        desc: '查看拥有该游戏的群友和游玩时长'
      },
      {
        title: '#steam成就排行 游戏名',
        desc: '按群友游戏成就完成率排行'
      },
      {
        title: '#steam猜游戏',
        desc: '可选猜截图|差评|价格|在线人数|群友游戏'
      },
      {
        title: '#steam答题 答案',
        desc: '参与群内猜游戏，支持#steam猜题提示/结束'
      },
      {
        title: '#steam答题排行',
        desc: '查看本群今日答题积分排行榜'
      },
      {
        title: '#steam群周报',
        desc: '查看最近7天群友游玩与库存变化报告，支持#steam群月报'
      },
      {
        title: '#steam开启群报告推送',
        desc: '管理员开启或关闭每日快照采集与周期报告推送'
      }
    ]
  },
  {
    group: 'steam相关信息',
    list: [
      {
        title: '#steam游戏信息',
        desc: '查看游戏简单信息,需要appid'
      },
      {
        title: '#steam成就统计',
        desc: '查看游戏全球成就完成度,需要appid'
      },
      {
        title: '#steam在线人数',
        desc: '查看某个游戏的在线人数,需要appid'
      },
      {
        title: '#steam搜索',
        desc: '搜索steam游戏'
      },
      {
        title: '#steam特惠',
        desc: '查看steam热销游戏'
      },
      {
        title: '#steam评论',
        desc: '查看某个游戏的热门评论,需要appid'
      },
      {
        title: '#steam最新评论',
        desc: '查看某个游戏的最新评论,需要appid'
      },
      {
        title: '#steam年度回顾分享图片',
        desc: '查看steam回顾分享图片,可指定年份'
      },
      {
        title: '#steam当前热玩排行',
        desc: '查看steam当前游玩人数排行'
      },
      {
        title: '#steam每日热玩排行',
        desc: '查看steam每日玩家数排行'
      },
      {
        title: '#steam热门新品排行',
        desc: '查看steam每月热门新品排行'
      },
      {
        title: '#steam热销排行',
        desc: '查看steam本周热销排行'
      },
      {
        title: '#steam上周热销排行',
        desc: '查看steam上周热销排行'
      },
      {
        title: '#steam年度畅销排行',
        desc: '查看steam年度畅销排行,可指定年份'
      },
      {
        title: '#steam年度新品排行',
        desc: '热玩|vr|抢先体验|deck|控制器'
      }
    ]
  },
  {
    group: 'Steam 优惠助手',
    list: [
      {
        title: '#steam喜加一',
        desc: '查看限时免费游戏与 Steam Key 赠送'
      },
      {
        title: '#steam史低 游戏名',
        desc: '查询 ITAD 历史低价及本地观测最低价'
      },
      {
        title: '#steam订阅价格 30 游戏名',
        desc: '管理员订阅目标价格提醒，支持取消订阅'
      },
      {
        title: '#steam订阅史低 游戏名',
        desc: '管理员订阅史低提醒，支持取消订阅'
      },
      {
        title: '#steam共同愿望单优惠',
        desc: '查看至少两位群友愿望单中的折扣游戏'
      },
      {
        title: '#steam开启喜加一推送',
        desc: '管理员开启/关闭喜加一或共同愿望单优惠推送'
      },
      {
        title: '#steam优惠订阅列表',
        desc: '查看本群当前的优惠订阅项'
      }
    ]
  },
  {
    group: '主人功能',
    auth: 'master',
    list: [
      {
        title: '#steam设置',
        desc: '设置steam相关功能'
      },
      {
        title: '#steam主动推送',
        desc: '主动触发推送流程'
      },
      {
        title: '#steamKey状态',
        desc: '查看多 API Key 脱敏负载、冷却与动态并发状态'
      },
      {
        title: '#steam清除退群用户数据',
        desc: '清理本群已退群用户的推送记录'
      },
      {
        title: '#steam添加推送(黑|白)名单',
        desc: '黑名单中的群不会推送'
      },
      {
        title: '#steam删除推送(黑|白)名单',
        desc: '若配置,则只会推送白名单中的群'
      },
      {
        title: '#steam推送(黑|白)名单列表',
        desc: '查看推送(黑|白)名单列表'
      },
      {
        title: '#steam添加推送bot(黑|白)名单',
        desc: '黑名单Bot中的账号不会进行推送'
      },
      {
        title: '#steam删除推送bot(黑|白)名单',
        desc: '只会推送白名单Bot中的账号'
      },
      {
        title: '#steam推送(黑|白)名单列表',
        desc: '查看推送bot(黑|白)名单列表'
      }
    ]
  }
]
