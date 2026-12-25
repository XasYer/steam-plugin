import fs from 'fs'
import { join } from 'path'
import { Version } from '#components'
import { Sequelize, DataTypes, Op, fn, col } from 'sequelize'

const dataPath = join(Version.pluginPath, 'data')
if (!fs.existsSync(dataPath)) {
  fs.mkdirSync(dataPath)
}

const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: join(dataPath, 'data.db'),
  logging: false
})

await sequelize.authenticate()
await sequelize.query('PRAGMA busy_timeout = 5000')
await sequelize.query('PRAGMA journal_mode = WAL')
await sequelize.query('PRAGMA synchronous = NORMAL')

export {
  Op,
  fn,
  col,
  DataTypes,
  sequelize
}
