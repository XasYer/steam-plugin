import _ from 'lodash'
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
const [existingIndexes] = await sequelize.query("PRAGMA index_list('game')")
const hasUniqueAppid = Array.isArray(existingIndexes) && existingIndexes.some(
  idx => idx.name === 'game_appid_unique' && Number(idx.unique) === 1
)
if (!hasUniqueAppid) {
  await sequelize.query('DELETE FROM game WHERE id NOT IN (SELECT MAX(id) FROM game GROUP BY appid)')
  await sequelize.query('CREATE UNIQUE INDEX IF NOT EXISTS game_appid_unique ON game (appid)')
}

/**
 * 添加或更新游戏信息（依赖 appid 唯一索引 + ON CONFLICT 原子 upsert，避免并发插入重复行）
 * @param {GameColumns[]} games
 */
export async function add (games) {
  if (!Array.isArray(games)) {
    if (typeof games === 'object') {
      games = Object.values(games)
    } else {
      games = [games]
    }
  }
  const normalized = _.uniqBy(
    games.filter(i => i && i.appid != null).map(i => ({
      appid: String(i.appid),
      name: String(i.name ?? ''),
      community: i.community ?? false,
      header: i.header ?? false
    })),
    'appid'
  )
  if (!normalized.length) return []
  const now = new Date().toISOString()
  for (const chunk of _.chunk(normalized, 100)) {
    const placeholders = chunk.map(() => '(?, ?, ?, ?, ?, ?)').join(', ')
    const replacements = chunk.flatMap(item => [item.appid, item.name, item.community, item.header, now, now])
    await sequelize.query(
      `INSERT INTO game (appid, name, community, header, createdAt, updatedAt)
       VALUES ${placeholders}
       ON CONFLICT(appid) DO UPDATE SET
         name = excluded.name,
         community = excluded.community,
         header = excluded.header,
         updatedAt = excluded.updatedAt`,
      { replacements }
    )
  }
  return normalized
}

/**
 * 查询游戏信息
 * @param {string[]} appids
 * @returns {Promise<{[appid: string]: GameColumns}>}
 */
export async function get (appids) {
  if (!Array.isArray(appids)) appids = [appids]
  return await table.findAll({
    where: {
      appid: {
        [Op.in]: appids.map(String)
      }
    }
  }).then(res => res.map(i => i.dataValues)).then(i => _.keyBy(i, 'appid'))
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
  return count > 0
}
