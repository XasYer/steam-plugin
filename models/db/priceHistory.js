import { sequelize, DataTypes } from './base.js'

/**
 * @typedef {Object} PriceHistoryColumns
 * @property {string} country 地区代码
 * @property {string} appid 游戏id
 * @property {string} currency 币种
 * @property {string} day 日期 YYYY-MM-DD
 * @property {number} cents 最低价（分）
 */

const key = () => ({ type: DataTypes.STRING, primaryKey: true, allowNull: false })

const table = sequelize.define('communityPriceHistory', {
  country: key(),
  appid: key(),
  currency: key(),
  day: key(),
  cents: DataTypes.INTEGER
}, {
  freezeTableName: true,
  timestamps: false,
  indexes: [{ fields: ['country', 'appid', 'currency'] }]
})

await table.sync()

export async function savePrice ({ country, appid, currency, day, cents }) {
  await sequelize.query(
    `INSERT INTO communityPriceHistory (country, appid, currency, day, cents)
     VALUES ($country, $appid, $currency, $day, $cents)
     ON CONFLICT (country, appid, currency, day) DO UPDATE SET cents = MIN(cents, excluded.cents)`,
    {
      bind: {
        country,
        appid: String(appid),
        currency,
        day,
        cents
      }
    }
  )
}

export async function getLow (country, appid, currency) {
  const row = await table.findOne({
    where: {
      country,
      appid: String(appid),
      currency
    },
    order: [['cents', 'ASC'], ['day', 'ASC']],
    raw: true
  })
  return row || null
}
