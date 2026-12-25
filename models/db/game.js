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
  freezeTableName: true,
  indexes: [{ fields: ['appid'] }]
})

await table.sync()

/**
 * 添加或更新游戏信息（避免并发写入重复 appid）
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
  const normalized = _.uniqBy(games.map(i => ({ ...i, appid: String(i.appid) })), 'appid')
  if (!normalized.length) return []
  const existing = await table.findAll({
    where: { appid: { [Op.in]: normalized.map(i => i.appid) } },
    attributes: ['appid'],
    raw: true
  })
  const known = new Set(existing.map(i => i.appid))
  const toInsert = normalized.filter(i => !known.has(i.appid))
  const toUpdate = normalized.filter(i => known.has(i.appid))
  const inserted = toInsert.length ? (await table.bulkCreate(toInsert)).map(i => i.dataValues) : []
  for (const item of toUpdate) {
    await table.update(item, { where: { appid: item.appid } })
  }
  return [...inserted, ...toUpdate]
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
