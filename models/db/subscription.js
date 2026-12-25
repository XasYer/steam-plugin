import { randomUUID } from 'node:crypto'
import { sequelize, DataTypes } from './base.js'

/**
 * @typedef {Object} SubscriptionColumns
 * @property {string} groupId 群id
 * @property {string} kind 订阅类型
 * @property {string} target 订阅目标
 * @property {string} botId 机器人id
 * @property {string} revision 订阅版本号
 * @property {Object} config 订阅配置
 * @property {Object} state 推送状态
 */

const key = () => ({ type: DataTypes.STRING, primaryKey: true, allowNull: false })

const table = sequelize.define('communitySubscription', {
  groupId: key(),
  kind: key(),
  target: key(),
  botId: DataTypes.STRING,
  revision: DataTypes.STRING,
  config: DataTypes.JSON,
  state: DataTypes.JSON
}, {
  freezeTableName: true,
  timestamps: false,
  indexes: [{ fields: ['kind', 'groupId'] }]
})

await table.sync()

export async function subscribe (groupId, botId, kind, target = '', config = {}) {
  const where = {
    groupId: String(groupId),
    kind,
    target: String(target)
  }
  const existing = await table.findOne({ where })
  if (existing && existing.botId === String(botId) && JSON.stringify(existing.config) === JSON.stringify(config)) {
    return
  }
  await table.upsert({
    ...where,
    botId: String(botId),
    revision: randomUUID(),
    config,
    state: {}
  })
}

export async function unsubscribe (groupId, kind, target = '') {
  return table.destroy({
    where: {
      groupId: String(groupId),
      kind,
      target: String(target)
    }
  })
}

export async function list (where = {}) {
  return table.findAll({ where }).then(rows => rows.map(row => row.get({ plain: true })))
}

export async function setState (subscription, state) {
  const { groupId, kind, target, revision } = subscription
  await table.update({ state }, {
    where: { groupId, kind, target, revision }
  })
}

/** 校验订阅是否仍存在且未被重建覆盖。 */
export async function isCurrent (subscription) {
  const row = await table.findOne({
    where: {
      groupId: String(subscription.groupId),
      kind: subscription.kind,
      target: String(subscription.target)
    },
    attributes: ['revision'],
    raw: true
  })
  return row?.revision === subscription.revision
}
