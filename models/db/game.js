import _ from 'lodash'
import { LruCache } from '../utils/cache.js'
import { sequelize, DataTypes, Op } from './base.js'

/**
 * @typedef {Object} GameColumns
 * @property {string} appid appid
 * @property {string} name 游戏名称
 * @property {string} community 社区icon
 * @property {string} header header图片
 */

export const table = sequelize.define('game', {
  id: {
    type: DataTypes.BIGINT,
    primaryKey: true,
    autoIncrement: true
  },
  appid: {
    type: DataTypes.STRING,
    allowNull: false
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false
  },
  community: {
    type: DataTypes.STRING,
    defaultValue: false
  },
  header: {
    type: DataTypes.STRING,
    defaultValue: false
  }
}, {
  freezeTableName: true
})

await table.sync()

async function hasAppidIndex () {
  const indexes = await sequelize.getQueryInterface().showIndex('game')
  return indexes.some(i => i.unique && !i.partial && i.fields.length === 1 && i.fields[0].attribute === 'appid')
}

// 旧数据库中同一 AppID 可能有多条记录，保留更新时间最近的一条。
if (!await hasAppidIndex()) {
  await sequelize.transaction({ type: 'IMMEDIATE' }, async transaction => {
    await sequelize.query(`DELETE FROM game WHERE id IN (
      SELECT id FROM (
        SELECT id, ROW_NUMBER() OVER (PARTITION BY appid ORDER BY updatedAt DESC, id DESC) AS rn FROM game
      ) WHERE rn > 1
    )`, { transaction })
    await sequelize.query('CREATE UNIQUE INDEX IF NOT EXISTS game_appid_unique ON game (appid)', { transaction })
  })
  // 事务使用独立连接，提交后让默认连接刷新表结构，确保首次 UPSERT 能识别唯一索引。
  if (!await hasAppidIndex()) throw new Error('游戏表缺少 AppID 唯一索引')
}

const memory = new LruCache(2000, 30 * 60 * 1000)

/**
 * 按 AppID 批量添加或更新游戏信息
 * @param {GameColumns[]} games
 */
export async function add (games) {
  if (!games) return []
  const list = Array.isArray(games) ? games : games.appid != null ? [games] : Object.values(games)
  const rows = _.uniqBy(list.filter(game => game?.appid != null).map(game => ({
    appid: String(game.appid), name: game.name, community: game.community, header: game.header
  })), 'appid')
  for (const batch of _.chunk(rows, 100)) {
    await table.bulkCreate(batch, {
      conflictAttributes: ['appid'],
      updateOnDuplicate: ['name', 'community', 'header', 'updatedAt']
    })
    for (const { appid } of batch) memory.delete(appid)
  }
  return rows
}

/**
 * 查询游戏信息
 * @param {string[]} appids
 * @returns {Promise<{[appid: string]: GameColumns}>}
 */
export async function get (appids) {
  if (!Array.isArray(appids)) appids = [appids]
  const result = {}
  const missing = []
  for (const appid of new Set(appids.map(String))) {
    const hit = memory.get(appid)
    if (hit) result[appid] = { ...hit }
    else missing.push(appid)
  }
  if (missing.length) {
    const rows = await table.findAll({ where: { appid: { [Op.in]: missing } } })
    for (const { dataValues: row } of rows) {
      memory.set(row.appid, row)
      result[row.appid] = { ...row }
    }
  }
  return result
}

/**
 * 修改游戏信息
 * @param {string} appid
 * @param {{
 *  name?: string
 *  community?: string
 *  header?: string
 * }} info
 * @returns {Promise<boolean>}
 */
export async function set (appid, info = {}) {
  appid = String(appid)
  const [count] = await table.update(info, { where: { appid } })
  memory.delete(appid)
  return count > 0
}
