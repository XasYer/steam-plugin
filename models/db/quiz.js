import { sequelize, DataTypes } from './base.js'

/**
 * @typedef {Object} QuizScoreColumns
 * @property {string} groupId 群id
 * @property {string} day 日期 YYYY-MM-DD
 * @property {string} userId 用户id
 * @property {number} points 当日积分
 * @property {number} wins 当日答对题数
 */

const key = () => ({ type: DataTypes.STRING, primaryKey: true, allowNull: false })

const table = sequelize.define('communityQuizScore', {
  groupId: key(),
  day: key(),
  userId: key(),
  points: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  wins: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  }
}, {
  freezeTableName: true,
  timestamps: false,
  indexes: [{ fields: ['groupId', 'day'] }]
})

await table.sync()

/**
 * 为群友累计当日猜题积分
 * @param {string} groupId
 * @param {string} day
 * @param {string} userId
 * @param {number} points
 */
export async function addScore (groupId, day, userId, points) {
  await sequelize.query(
    `INSERT INTO communityQuizScore (groupId, day, userId, points, wins)
     VALUES ($groupId, $day, $userId, $points, 1)
     ON CONFLICT (groupId, day, userId) DO UPDATE SET points = points + excluded.points, wins = wins + 1`,
    {
      bind: {
        groupId: String(groupId),
        day,
        userId: String(userId),
        points
      }
    }
  )
}

/**
 * 查询本群当日猜题积分排行
 * @param {string} groupId
 * @param {string} day
 * @param {number} [limit=10]
 * @returns {Promise<QuizScoreColumns[]>}
 */
export async function getScores (groupId, day, limit = 10) {
  return table.findAll({
    where: {
      groupId: String(groupId),
      day
    },
    order: [['points', 'DESC'], ['wins', 'DESC'], ['userId', 'ASC']],
    limit,
    raw: true
  })
}
