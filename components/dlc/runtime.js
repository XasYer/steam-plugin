import { redact } from '../redact.js'
import { isDeepStrictEqual } from 'node:util'
import { Bot } from '#lib'
import { createScope } from '../services/registry.js'
import { createServices } from './services.js'
import { withTimeout } from './loader.js'
import { Config, Render } from '#components'
import { api, utils } from '#models'
import { createTask } from '../../models/task/scheduler.js'

const hooks = ['init', 'enable', 'disable', 'onConfigChange', 'destroy']

// 每个 DLC 只维护一套生命周期，与指令数量、优先级分组无关。
export default class DlcRuntime {
  active = false
  initialized = false
  disposed = true
  pending = Promise.resolve()
  listeners = []

  stats = new Map()
  lastError = ''

  constructor (id, dlc, info, revision) {
    this.id = id
    this.dlc = dlc
    this.info = info
    this.revision = revision
    this.services = createServices(this)
    const { events = [], tasks = [] } = dlc
    for (const key of hooks) {
      if (dlc[key] !== undefined && typeof dlc[key] !== 'function') throw new Error(key + ' 必须为函数')
    }
    if (!Array.isArray(events) || !Array.isArray(tasks)) throw new Error('events 和 tasks 必须为数组')
    if (events.length && (!Bot?.on || !(Bot.off || Bot.removeListener))) {
      throw new Error('当前框架不支持 Bot 事件订阅与解绑')
    }
    for (const { event, run } of events) {
      if (typeof event !== 'string' || !event.trim() || typeof run !== 'function') throw new Error('无效的事件声明')
    }
    const names = new Set()
    this.timers = tasks.map(({ name, cron, run }) => {
      if (!name || typeof name !== 'string' || names.has(name) || typeof run !== 'function') throw new Error('无效或重复的任务名 ' + name)
      if (!['string', 'number', 'function'].includes(typeof cron)) throw new Error('无效的任务时间 ' + name)
      names.add(name)
      return createTask('DLC ' + id + ' · ' + name, config => typeof cron === 'function' ? cron(config) : cron, () => {
        if (this.enabled()) return this.measure('任务 ' + name, () => run(this.context()))
      })
    })
  }

  enabled = () => this.active && !this.disposed && Config.isDlcEnabled(this.id) && this.available()

  redact (message) {
    let text = redact(message, Config.steam)
    for (const [key, item] of Object.entries(this.dlc.settings || {})) {
      if (!item.sensitive) continue
      for (const value of [this.config?.[key], this.previous?.[key]]) {
        if (value) text = text.replaceAll(value, '***')
      }
    }
    return text
  }

  async measure (label, run) {
    const start = performance.now()
    const stat = this.stats.get(label) || { calls: 0, errors: 0, total: 0, max: 0 }
    this.stats.set(label, stat)
    try {
      return await run()
    } catch (error) {
      stat.errors++
      const message = this.redact(error?.message || error)
      this.services.record('error', label + ' 执行失败 ' + message)
      throw new Error(message)
    } finally {
      stat.calls++
      const ms = performance.now() - start
      stat.total += ms
      stat.max = Math.max(stat.max, ms)
    }
  }

  async hook (key, ...args) {
    if (!this.dlc[key]) return
    return this.measure(key, () => withTimeout(() => this.dlc[key](...args), this.info.timeout, key))
  }

  context (config = Config.getDlcConfig(this.id)) {
    const { db, cache, render, logger } = this.services
    const values = config === this.config ? structuredClone(config) : config
    return { ...this.extensions, id: this.id, config: values, signal: this.controller?.signal, api, db, cache, utils, Render, render, logger }
  }

  listen () {
    for (const { event, run } of this.dlc.events || []) {
      const listener = async e => {
        if (!this.enabled()) return
        try {
          await this.measure('事件 ' + event, () => run(e, this.context()))
        } catch (error) {
          this.services.report('error', '事件 ' + event + ' 执行失败 ' + error.message)
        }
      }
      Bot.on(event, listener)
      this.listeners.push(() => (Bot.off || Bot.removeListener).call(Bot, event, listener))
    }
  }

  async stop () {
    this.active = false
    this.controller?.abort()
    for (const remove of this.listeners.splice(0)) remove()
    for (const timer of this.timers) timer.stopTimer()
    await this.hook('disable', this.context())
  }

  async sync () {
    if (this.disposed) return
    this.updating = true
    const wasActive = this.active
    try {
      await this.applyConfig()
      this.lastError = ''
    } catch (error) {
      this.lastError = this.redact(error.message)
      throw new Error(this.lastError)
    } finally {
      this.updating = false
      if (wasActive !== this.active) await this.onStatus?.()
    }
  }

  async applyConfig () {
    const previous = this.config
    const config = Config.getDlcConfig(this.id)
    this.previous = previous
    this.config = config
    if (!config.enabled || !this.available()) {
      if (this.active) await this.stop()
      return
    }
    if (this.active && isDeepStrictEqual(previous, config)) return
    const initializing = !this.initialized
    try {
      if (!this.active) {
        this.controller = new AbortController()
        const { signal } = this.controller
        const { db, cache, logger } = this.services
        // 注册在 enable 成功后对外生效。旧上下文只绑定本次启动的信号。
        this.extensions = createScope(this.id, signal, {
          active: this.enabled, commands: this.commands, local: { db, cache, logger },
          redact: error => this.redact(error), report: this.services.report
        })
        if (!this.initialized) {
          await this.hook('init', this.context(config))
          this.initialized = true
        }
        await this.hook('enable', this.context(config))
        this.listen()
      } else {
        await this.hook('onConfigChange', this.context(config), previous)
      }
      for (const timer of this.timers) timer.startTimer(config, true)
      await this.onReady?.()
      this.active = true
    } catch (error) {
      // init 可能只执行了一部分，超时也必须给扩展机会回收自有资源。
      await this.stop().catch(e => this.services.report('error', '停用失败 ' + e.message))
      if (initializing) {
        this.initialized = false
        await this.hook('destroy', this.context()).catch(e => this.services.report('error', '清理失败 ' + e.message))
      }
      throw error
    }
  }

  // 同一次面板保存可能写入多个字段，文件监听还会再通知一次。
  refresh = () => {
    if (this.disposed) return
    this.pending = this.pending.then(() => this.sync()).catch(error => {
      this.services.report('error', '更新失败 ' + error.message)
      return error
    })
    // 钩子内写入配置时只排队，不能等待自己执行结束。
    if (!this.updating) return this.pending
  }

  destroy = async () => {
    if (this.disposed) return
    this.disposed = true
    await this.pending
    try {
      if (this.active) await this.stop()
    } finally {
      if (this.initialized) {
        this.initialized = false
        await this.hook('destroy', this.context())
      }
    }
  }

  async start () {
    this.disposed = false
    this.pending = Promise.resolve().then(() => this.sync())
    try {
      await this.pending
    } catch (error) {
      this.pending = Promise.resolve()
      throw error
    }
  }
}
