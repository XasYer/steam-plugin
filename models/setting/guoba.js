import { cfgSchema } from './schema.js'

const components = {
  string: 'Input',
  boolean: 'Switch',
  number: 'InputNumber',
  array: 'GSelectGroup'
}

function componentProps (item, dlc) {
  const props = { ...item, input: undefined }
  if (dlc && item.component === 'Input') props.type = item.sensitive ? 'password' : 'text'
  if (dlc && item.options) props.options = item.options.map(value => ({ label: String(value), value }))
  return props
}

export function getGuobaSchemas () {
  const entries = []
  for (const [file, group] of Object.entries(cfgSchema)) {
    if (file === 'setAll') continue
    entries.push({ label: group.title, component: 'SOFT_GROUP_BEGIN' })
    for (const [key, item] of Object.entries(group.cfg)) {
      entries.push({
        field: file + '.' + key,
        label: item.title,
        bottomHelpMessage: item.desc,
        component: item.component || components[item.type],
        componentProps: componentProps(item, group.dlc)
      })
    }
  }
  return entries
}
