import lodash from 'lodash'
import { Config } from '#components'
import { setting } from '#models'

export function supportGuoba () {
  return {
    pluginInfo: {
      name: 'steam-plugin',
      title: 'steam-plugin',
      author: '@小叶',
      authorLink: 'https://github.com/XasYer',
      link: 'https://github.com/XasYer/steam-plugin',
      isV3: true,
      isV2: false,
      description: '提供 steam 相关功能',
      icon: 'mdi:steam'
    },
    configInfo: {
      get schemas () {
        return setting.getGuobasChemas()
      },
      getConfigData () {
        return Config.getConfigGroups(true)
      },
      setConfigData (data, { Result }) {
        const config = Config.getConfigGroups()
        const updates = []
        for (const key in data) {
          const [name, field] = key.split('.')
          const group = setting.cfgSchema[name]
          if (!Object.hasOwn(config, name) || !group?.cfg || !Object.hasOwn(group.cfg, field)) continue
          if (group.dlc && group.cfg[field].sensitive && data[key] === '••••••••') continue
          const value = group.dlc ? setting.parseDlcValue(group.cfg[field], data[key]) : data[key]
          if (value === undefined) return Result.error(`请检查「${group.cfg[field].key}」的设置值`)
          if (!lodash.isEqual(config[name][field], value)) updates.push([name, field, value])
        }
        const pending = updates.map(args => Config.modify(...args))
        const success = () => Result.ok({}, '𝑪𝒊𝒂𝒍𝒍𝒐～(∠・ω< )⌒★')
        if (!updates.some(([name, key]) => setting.cfgSchema[name].dlc && key === 'enabled')) return success()
        return Promise.all(pending).then(results => {
          const error = results.find(item => item instanceof Error)
          return error ? Result.error('设置失败，' + error.message) : success()
        })
      }
    }
  }
}
