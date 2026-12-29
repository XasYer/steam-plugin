import { cfgSchema } from './schema.js'

export { cfgSchema }
export { dlcSetting, parseDlcValue } from './dlc.js'
// 保留旧拼写，兼容直接调用该接口的 DLC。
export { getGuobaSchemas, getGuobaSchemas as getGuobasChemas } from './guoba.js'

// DLC 可以动态注册或卸载。每次从当前定义生成指令索引，不把索引字段回写给配置或面板。
export function getCfgSchemaMap () {
  const entries = {}
  for (const [fileName, group] of Object.entries(cfgSchema)) {
    for (const [cfgKey, item] of Object.entries(group.cfg)) {
      entries[item.key] = { ...item, cfgKey, fileName }
    }
  }
  return entries
}
