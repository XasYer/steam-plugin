import { sequelize, DataTypes, Op } from './base.js'

/**
 * @typedef {Object} LibrarySnapshotColumns
 * @property {string} groupId 群id
 * @property {string} steamId steamId
 * @property {string} day 日期 YYYY-MM-DD
 * @property {string} userId 用户id
 * @property {number} capturedAt 采集时间戳（秒）
 * @property {Array<{ appid: number, name: string, playtime_forever: number }>} games 库存快照
 */

/**
 * @typedef {Object} CoPlayColumns
 * @property {string} groupId 群id
 * @property {string} day 日期 YYYY-MM-DD
 * @property {string} appid 游戏id
 * @property {string} name 游戏名称
 * @property {number} peak 同时游玩最高人数
 */

const key = () => ({ type: DataTypes.STRING, primaryKey: true, allowNull: false })
const tableOptions = { freezeTableName: true, timestamps: false }

const snapshots = sequelize.define('communityLibrarySnapshot', {
  groupId: key(),
  steamId: key(),
  day: key(),
  userId: DataTypes.STRING,
  capturedAt: DataTypes.BIGINT,
  games: DataTypes.JSON
}, {
  ...tableOptions,
  indexes: [{ fields: ['groupId', 'day'] }]
})

const coPlay = sequelize.define('communityCoPlay', {
  groupId: key(),
  day: key(),
  appid: key(),
  name: DataTypes.STRING,
  peak: DataTypes.INTEGER
}, {
  ...tableOptions,
  indexes: [{ fields: ['groupId', 'day'] }]
})

await snapshots.sync()
await coPlay.sync()

export async function saveSnapshot ({ groupId, steamId, day, userId, capturedAt, games }) {
  await sequelize.query(
    `INSERT OR IGNORE INTO communityLibrarySnapshot (groupId, steamId, day, userId, capturedAt, games)
     VALUES ($groupId, $steamId, $day, $userId, $capturedAt, $games)`,
    {
      bind: {
        groupId: String(groupId),
        steamId: String(steamId),
        day,
        userId: String(userId),
        capturedAt,
        games: JSON.stringify(games)
      }
    }
  )
}

export async function getSnapshots (groupId, startDay) {
  return snapshots.findAll({
    where: {
      groupId: String(groupId),
      day: { [Op.gte]: startDay }
    },
    order: [['capturedAt', 'ASC']]
  }).then(rows => rows.map(row => row.get({ plain: true })))
}

/** 仅查询快照元数据，避免反序列化整段周期的所有游戏库 JSON。 */
export async function getSnapshotMeta (groupId, startDay) {
  return snapshots.findAll({
    where: {
      groupId: String(groupId),
      day: { [Op.gte]: startDay }
    },
    attributes: ['groupId', 'steamId', 'userId', 'day', 'capturedAt'],
    order: [['capturedAt', 'ASC']],
    raw: true
  })
}

/** 按选定基线精准读取所需快照的完整游戏列表。 */
export async function getSnapshotsByKeys (groupId, keys) {
  if (!keys.length) return []
  return snapshots.findAll({
    where: {
      groupId: String(groupId),
      [Op.or]: keys.map(({ steamId, day }) => ({ steamId: String(steamId), day }))
    }
  }).then(rows => rows.map(row => row.get({ plain: true })))
}

export async function saveCoPlay ({ groupId, day, appid, name, peak }) {
  await sequelize.query(
    `INSERT INTO communityCoPlay (groupId, day, appid, name, peak)
     VALUES ($groupId, $day, $appid, $name, $peak)
     ON CONFLICT (groupId, day, appid) DO UPDATE SET peak = MAX(peak, excluded.peak), name = excluded.name`,
    {
      bind: {
        groupId: String(groupId),
        day,
        appid: String(appid),
        name,
        peak
      }
    }
  )
}

export async function getCoPlay (groupId, startDay) {
  return coPlay.findAll({
    where: {
      groupId: String(groupId),
      day: { [Op.gte]: startDay }
    },
    raw: true
  })
}

export async function pruneReports (day) {
  await snapshots.destroy({ where: { day: { [Op.lt]: day } } })
  await coPlay.destroy({ where: { day: { [Op.lt]: day } } })
}
