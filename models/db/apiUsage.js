import * as db from './base.js'

let lastCleanup

// 同一接口每天只占一行。SQLite 负责原子累加，跨日时仅保留最近三个自然日。
export async function record (day, endpoint) {
  await db.run(`INSERT INTO apiUsage (day, endpoint, count) VALUES (?, ?, 1)
    ON CONFLICT(day, endpoint) DO UPDATE SET count = count + 1`, [day, endpoint])
  if (day !== lastCleanup) {
    lastCleanup = day
    await db.run("DELETE FROM apiUsage WHERE day < date(?, '-2 days')", [day])
  }
}

export function list (today, yesterday) {
  return db.all('SELECT day, endpoint, count FROM apiUsage WHERE day IN (?, ?)', [today, yesterday])
}
