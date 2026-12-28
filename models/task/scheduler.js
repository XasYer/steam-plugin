import schedule from 'node-schedule'
import { logger } from '#lib'
import { Config } from '#components'

/** 手动推送和定时推送共用同一个执行标记，热更新不重置正在执行的任务。 */
export function createTask (name, getTime, run) {
  let cancel
  let scheduledTime
  let running = false

  async function callback (options) {
    if (running) {
      logger.debug(`${name}仍在执行，跳过本次触发`)
      return false
    }
    running = true
    const start = Date.now()
    try {
      await run(options)
      return true
    } catch (error) {
      logger.error(`${name}执行失败`, error.message)
      return false
    } finally {
      running = false
      logger.debug(`${name}耗时 ${Date.now() - start}ms`)
    }
  }

  function stopTimer () {
    cancel?.()
    cancel = undefined
    scheduledTime = undefined
  }

  function startTimer (config = Config.push, strict = false) {
    const time = getTime(config)
    if (cancel && time === scheduledTime) return
    stopTimer()
    if (time === false || (!strict && !time)) return
    try {
      if (strict && !((typeof time === 'string' && time.trim()) || Number.isFinite(time))) {
        throw new Error('任务时间必须为分钟数或 cron 表达式')
      }
      const minutes = Number(time)
      if (minutes === 0) return
      if (!Number.isNaN(minutes)) {
        const delay = minutes * 60000
        if (delay < 1 || delay > 2147483647) throw new Error('间隔超出定时器范围')
        const timer = setInterval(callback, delay)
        cancel = () => clearInterval(timer)
      } else {
        const job = schedule.scheduleJob(time, callback)
        if (!job) throw new Error('无效的 cron 表达式')
        cancel = () => job.cancel()
      }
      scheduledTime = time
    } catch (error) {
      if (strict) throw new Error(name + ' 定时设置无效，' + error.message)
      logger.error(`${name}定时设置无效 (${time})`, error.message)
    }
  }

  return { startTimer, stopTimer, callback }
}
