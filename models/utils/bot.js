import { Bot, common, logger, segment } from '#lib'
import { Config, Version } from '#components'
import { db } from '#models'

/**
 * 获得bot
 * @param {string} botId
 * @returns {any}
 */
export function getBot (botId) {
  switch (Version.BotName) {
    case 'Karin':
      return Bot.getBot(botId)
    case 'Trss-Yunzai':
      return Config.push.randomBot ? Bot : Bot[botId]
    case 'Miao-Yunzai': {
      const bot = Bot[botId]
      return bot || Bot
    }
  }
}

// QQ 适配器常用数字 ID，其他平台的长 ID 不能转成不精确的数字。
function toYunzaiId (id) {
  const number = Number(id)
  return Number.isSafeInteger(number) && String(number) === String(id) ? number : id
}

/**
 * 获取用户名
 * @param {string} botId
 * @param {string} uid
 * @param {string?} gid
 * @returns {Promise<string|false>} 获取失败时返回 false，由调用方决定是否使用用户 ID
 */
export async function getUserName (botId, uid, gid) {
  try {
    const bot = getBot(botId)
    if (Version.BotName === 'Karin') {
      if (!gid) return uid
      const info = await bot.GetGroupMemberInfo(gid, uid)
      return info?.card || info?.nick || info?.nickname || false
    }
    uid = toYunzaiId(uid)
    if (gid) {
      const group = bot.pickGroup(toYunzaiId(gid))
      const member = await group.pickMember(uid)
      const info = member.getInfo ? await member.getInfo() : member.info || member
      return info?.card || info?.nickname || info?.nick || false
    }
    const user = bot.pickFriend(uid)
    const info = await user.getInfo?.() || user.info || user
    return info?.nickname || false
  } catch {
    return false
  }
}

/** Bot 离线和群成员查询失败需要分开处理，离线时不能清理订阅。 */
export async function isBotOnline (botId, groupId) {
  try {
    let bot = getBot(botId)
    if (Version.BotName === 'Trss-Yunzai' && Config.push.randomBot) {
      const group = bot.pickGroup(toYunzaiId(groupId))
      if (!group) return false
      bot = group.bot || bot
    }
    if (!bot || bot.online === false || bot.stat?.online === false) return false
    if (Version.BotName !== 'Karin' && typeof bot.pickGroup !== 'function') return false
    if (bot.ws?.readyState != null && bot.ws.readyState !== 1) return false
    if (typeof bot.isOnline === 'function') return (await bot.isOnline()) !== false
    return bot.isOnline !== false
  } catch {
    return false
  }
}

/** 仅推送任务使用。获取不到群昵称时，按退群设置决定是否继续推送或清理记录。 */
export async function getPushUserName ({ botId, userId, groupId, steamId }, unboundName) {
  if (!await isBotOnline(botId, groupId)) return false
  // 旧数据中 userId 为 0 表示尚未绑定群用户。
  if (userId == '0') return unboundName || steamId
  const name = await getUserName(botId, userId, groupId)
  if (name !== false) return name
  if (!await isBotOnline(botId, groupId)) return false
  if (Config.push.pushAfterLeave) return userId
  if (Config.push.cleanAfterLeave) {
    try {
      const count = await db.push.delByUserIdAndGroupId(userId, groupId)
      if (count) logger.info(`获取群 ${groupId} 用户 ${userId} 的昵称失败，已清理 ${count} 条推送记录`)
    } catch (error) {
      logger.error(`清理群 ${groupId} 用户 ${userId} 的推送记录失败`, error)
    }
  }
  return false
}

/**
   * 获取用户头像
   * @param {string} botId
   * @param {string} uid
   * @param {string?} gid
   * @returns {Promise<string>}
   */
export async function getUserAvatar (botId, uid, gid) {
  try {
    const bot = getBot(botId)
    if (Version.BotName === 'Karin') {
      const avatarUrl = await bot.getAvatarUrl(uid, 100)
      return avatarUrl || ''
    } else {
      uid = toYunzaiId(uid)
      if (gid) {
        const group = bot.pickGroup(toYunzaiId(gid))
        const avatarUrl = (await group.pickMember(uid)).getAvatarUrl(100)
        return avatarUrl || bot.avatar
      } else {
        const user = bot.pickUser(uid)
        const avatarUrl = await user.getAvatarUrl(100)
        return avatarUrl || bot.avatar || ''
      }
    }
  } catch {
    return ''
  }
}

const groupMemberCache = new Map()
const groupMemberCacheTtlMs = 60 * 1000
const groupMemberCacheMax = 200

/**
   * 获取某个群的群成员列表（常规查询默认 60 秒内存缓存，退群清理等关键操作传 force=true 强制刷新）
   * @param {string} botId
   * @param {string} groupId
   * @param {boolean} [force=false]
   * @returns {Promise<string[]>}
   */
export async function getGroupMemberList (botId, groupId, force = false) {
  const cacheKey = `${botId}:${groupId}`
  if (!force) {
    const cached = groupMemberCache.get(cacheKey)
    if (cached && cached.expiresAt > Date.now()) {
      return [...cached.ids]
    }
    if (cached) groupMemberCache.delete(cacheKey)
  }
  try {
    const bot = getBot(botId)
    let ids
    if (Version.BotName === 'Karin') {
      const memberList = await bot.GetGroupMemberList(groupId)
      ids = memberList.map(i => i.uid)
    } else {
      const group = bot.pickGroup(toYunzaiId(groupId))
      if (group.getMemberMap) {
        const memberMap = await group.getMemberMap(force)
        if (!(memberMap instanceof Map)) return []
        ids = [...memberMap.keys()]
      } else {
        const members = await group.getMemberList()
        ids = members.map(i => i.user_id ?? i.uid ?? i)
      }
    }
    // 成员 ID 异常时整批作废，避免用不完整的名单清理推送。
    const valid = ids.every(id => typeof id === 'string'
      ? id.trim() !== '' && id !== '0'
      : Number.isSafeInteger(id) && id !== 0)
    if (!valid) return []
    const normalized = ids.map(String)
    if (normalized.length) {
      if (groupMemberCache.size >= groupMemberCacheMax && !groupMemberCache.has(cacheKey)) {
        const oldest = groupMemberCache.keys().next().value
        if (oldest !== undefined) groupMemberCache.delete(oldest)
      }
      groupMemberCache.set(cacheKey, { ids: normalized, expiresAt: Date.now() + groupMemberCacheTtlMs })
    }
    return normalized
  } catch (error) {
    logger.warn('获取群成员列表失败', botId, groupId, error.status || error.code || error.message)
    return []
  }
}

/**
   * 获取at的id,没有则返回用户id
   * @param {string|string[]} at
   * @param {string} id
   * @returns {string}
   */
export function getAtUid (at, id) {
  if (Version.BotName === 'Karin') {
    if (typeof at === 'string') {
      return at
    }
    if (at.length) {
      return at[at.length - 1]
    } else {
      return id
    }
  } else {
    return at || id
  }
}

/**
 * 判断机器人在目标群内是否处于禁言状态（单独禁言或非管理员遇全员禁言）
 * @param {string} botId
 * @param {string} groupId
 * @returns {boolean}
 */
export function isGroupMuted (botId, groupId) {
  try {
    const bot = getBot(botId)
    if (!bot || Version.BotName === 'Karin' || typeof bot.pickGroup !== 'function') return false
    const group = bot.pickGroup(toYunzaiId(groupId))
    if (!group) return false
    const muteLeft = Number(group.mute_left)
    if (muteLeft > 0) return true
    if (group.all_muted && !group.is_admin && !group.is_owner) return true
    return false
  } catch {
    return false
  }
}

function isSendSuccess (result) {
  if (result === false || result == null) return false
  if (typeof result === 'object') {
    const hasError = Array.isArray(result.error) ? result.error.length > 0 : Boolean(result.error)
    const hasData = Array.isArray(result.data) ? result.data.length > 0 : false
    const hasMsgId = Array.isArray(result.message_id)
      ? result.message_id.length > 0
      : Boolean(result.message_id || result.messageId || result.seq)
    if (hasError && !hasData && !hasMsgId) return false
  }
  return true
}

/**
   * 主动发送群消息
   * @param {string} botId
   * @param {string} gid
   * @param {any} msg
   * @returns {Promise<any>}
   */
export async function sendGroupMsg (botId, gid, msg) {
  try {
    const bot = getBot(botId)
    if (!bot) {
      return false
    }
    if (isGroupMuted(botId, gid)) {
      logger.debug(`群 ${gid} 处于禁言状态，跳过主动发送`)
      return false
    }
    const result = Version.BotName === 'Karin'
      ? await Bot.sendMsg(botId, { scene: 'group', peer: gid }, msg)
      : await bot.pickGroup(toYunzaiId(gid)).sendMsg(msg)
    if (!isSendSuccess(result)) {
      const err = Array.isArray(result?.error) ? result.error[0] : result?.error
      logger.warn(`群消息发送失败: ${gid}`, err?.message || err?.code || '')
      return false
    }
    return result
  } catch (error) {
    logger.error(`群消息发送失败: ${gid}`, error)
    return false
  }
}

/**
   * 制作并发送转发消息（适配器不支持时自动回退普通文本回复）
   * @param {any} e
   * @param {any[]} msg
   * @param {string} [title]
   */
export async function makeForwardMsg (e, msg, title = 'Steam 助手消息') {
  const list = Array.isArray(msg) ? msg.filter(Boolean) : [msg].filter(Boolean)
  if (!list.length) return ''
  try {
    if (Version.BotName === 'Karin') {
      const nodes = list.map(i => typeof i === 'string' ? segment.text(i) : i)
      const forward = common.makeForward(nodes, e.selfId, e.bot?.account?.name || title)
      return await e.bot.sendForwardMsg(e.contact, forward)
    }
    if (typeof common?.makeForwardMsg === 'function') {
      const forward = await common.makeForwardMsg(e, list, title)
      if (forward) return await e.reply(forward)
    }
  } catch (error) {
    logger.warn('发送转发消息失败，回退普通文本回复', error.message)
  }
  const fallback = list.map(item => typeof item === 'string' ? item : String(item)).join('\n\n')
  return await e.reply(fallback)
}

/**
 * 智能回复：短内容直接发文本，长内容或多段引导自动折叠为合并转发消息避免刷屏。
 * @param {any} e
 * @param {string|string[]} content
 * @param {{ title?: string, thresholdLines?: number, thresholdChars?: number, forceForward?: boolean }} [options]
 * @returns {Promise<boolean|string>}
 */
export async function replySmart (e, content, {
  title = 'Steam 助手引导',
  thresholdLines = 8,
  thresholdChars = 260,
  forceForward = false
} = {}) {
  const blocks = (Array.isArray(content) ? content : [content]).map(item => String(item || '').trim()).filter(Boolean)
  if (!blocks.length) return true
  const joined = blocks.join('\n\n')
  const lineCount = joined.split('\n').length
  const shouldForward = forceForward || (blocks.length >= 2 && (lineCount > thresholdLines || joined.length > thresholdChars))
  if (shouldForward) {
    await makeForwardMsg(e, blocks, title)
    return true
  }
  return joined
}

/**
 * 检查黑白名单 返回ture表示通过
 * @param {string} gid
 * @returns {{success: boolean, message?: string}}
 */
export function checkGroup (gid) {
  if (Config.push.whiteGroupList.length && !Config.push.whiteGroupList.some(id => id == gid)) {
    return {
      success: false,
      message: Config.tips.noWhiteGroupTips
    }
  }
  if (Config.push.blackGroupList.length && Config.push.blackGroupList.some(id => id == gid)) {
    return {
      success: false,
      message: Config.tips.blackGroupTips
    }
  }
  return {
    success: true
  }
}
