import fs from 'fs'
import sqlite3 from 'sqlite3'
import { join } from 'path'
import { Version } from '#components'
import { Sequelize, DataTypes, Op, fn, col } from 'sequelize'

const dataPath = join(Version.pluginPath, 'data')
if (!fs.existsSync(dataPath)) {
  fs.mkdirSync(dataPath)
}

// Sequelize 的 SQLite 事务会单独打开连接，必须在 BEGIN 之前完成连接级设置。
class Database extends sqlite3.Database {
  constructor (file, flags, ready) {
    super(file, flags, function (error) {
      if (error) return ready(error)
      // 由驱动控制锁等待，避免覆盖 TRSS 的短等待和异步重试机制。
      this.configure('busyTimeout', 5000)
      this.exec('PRAGMA synchronous = NORMAL;', ready)
    })
  }
}

const sequelize = new Sequelize({
  dialectModule: { ...sqlite3, Database },
  dialect: 'sqlite',
  storage: join(dataPath, 'data.db'),
  logging: false
})

await sequelize.authenticate()
await sequelize.query('PRAGMA journal_mode = WAL')

export {
  Op,
  fn,
  col,
  DataTypes,
  sequelize
}
