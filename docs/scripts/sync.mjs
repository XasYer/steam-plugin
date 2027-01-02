import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { parse, stringify } from 'yaml'

// 仅维护者手动更新手册时读取指定的主插件源码。日常预览、测试、发布都使用手册内的资料。
if (!process.argv[2]) throw new Error('请指定可信的主插件目录，例如 npm run sync -- ../../steam-plugin')
const source = resolve(process.argv[2])
const content = fileURLToPath(new URL('../content/', import.meta.url))
const read = (path) => readFileSync(resolve(source, path), 'utf8').replace(/\r\n/g, '\n')
const manifest = JSON.parse(read('package.json'))
if (manifest.name !== 'steam-plugin' || !manifest.version) throw new Error('请选择主插件的源码目录')

const { cfgSchema } = await import(pathToFileURL(resolve(source, 'models/setting/schema.js')))
const groups = {}
for (const [file, group] of Object.entries(cfgSchema)) {
  if (file === 'setAll') continue
  const defaults = parse(read('config/default_config/' + file + '.yaml'))
  const fields = {}
  for (const [name, field] of Object.entries(group.cfg)) {
    if (!Object.hasOwn(defaults, name)) throw new Error('默认模板缺少配置项 ' + file + '.' + name)
    const value = defaults[name] ?? field.def
    if (/key|proxy|password|token|cookie|secret/i.test(name) && String(value ?? '').trim())
      throw new Error('请先清空默认模板中的敏感值 ' + file + '.' + name)
    const { title, key, type, desc, min, max, options } = field
    fields[name] = { title, key, type, value, desc, min, max, options: options?.map(({ value, label }) => ({ value, label })) }
  }
  groups[file] = { title: group.title, fields }
}
const tips = parse(read('config/default_config/tips.yaml'))
const reference = stringify({ version: manifest.version, groups, tips }, { lineWidth: 0 })
const dlc = read('dlc/README.md').replace(/\]\(\.\.\/([^)]*)\)/g, (_, path) => {
  const kind = path.endsWith('/') ? 'tree' : 'blob'
  return '](https://github.com/XasYer/steam-plugin/' + kind + '/main/' + path + ')'
})
const changes = read('CHANGELOG.md').split(/^## /m).slice(1, 5)
if (!changes.length || !dlc.includes('## 安装和移除')) throw new Error('请检查更新记录和 DLC 手册的标题')
const changelog = changes.map((s) => '## ' + s.replace(/^\[([^\]]+)\]\([^)]+\)/, '$1')).join('\n').trimEnd() + '\n'

writeFileSync(resolve(content, 'reference.yaml'), reference)
writeFileSync(resolve(content, 'dlc.md'), dlc)
writeFileSync(resolve(content, 'changelog.md'), changelog)
console.log('已同步公开文档资料，主插件版本 ' + manifest.version + '。请检查差异并运行 npm test 和 npm run build。')
