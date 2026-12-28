import helpTheme from './theme.js'
export { helpList } from './help.js'

export {
  helpTheme
}

let apps

export function bindApps (registry) {
  apps = registry
}

export function available (item) {
  if (!item.app) return true
  if (apps?.[item.app]) return true
  return Object.values(apps || {}).some(app => app.nativeId === item.app && app.enabled?.())
}
