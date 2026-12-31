import { execFile } from 'node:child_process'
import { promises as fs } from 'node:fs'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'
import { idPattern, stat } from './paths.js'
import { invalidatePackages } from './loader.js'
import { packageBackup, packagesChanged, readPackages, replacePackages } from './packages.js'

const run = promisify(execFile)

function checkId (id) {
  if (typeof id !== 'string' || !idPattern.test(id) || /^(?:node_modules|con|prn|aux|nul|com\d|lpt\d)$/.test(id)) {
    throw new Error('请指定有效的目录名，只支持小写英文、数字、下划线和短横线')
  }
}

function repository (input) {
  let url
  try { url = new URL(input) } catch { /* 统一返回用法，不回显凭据 */ }
  if (!url || url.protocol !== 'https:' || url.username || url.password || url.search || url.hash ||
    !/^https:\/\/[^\s\\@?#]+$/i.test(input) || !/[^/]/.test(url.pathname)) {
    throw new Error('请使用不含账号、密码和查询参数的 HTTPS Git 仓库地址')
  }
  return url
}

export function installTarget (source, alias) {
  const url = repository(source)
  const name = url.pathname.split('/').filter(Boolean).pop().replace(/\.git$/i, '')
  const id = alias || name.toLowerCase().replaceAll('.', '-')
  checkId(id)
  return { id, url: url.href }
}

// 不通过 shell 拼接聊天输入，不继承外层 Git 工作树，也不等待交互式凭据。
async function git (cwd, args, hint) {
  const env = { ...process.env, GIT_ALLOW_PROTOCOL: 'https', GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' }
  for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_COMMON_DIR', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY']) delete env[key]
  const options = ['-c', 'core.hooksPath=/dev/null', '-c', 'submodule.recurse=false']
  try {
    const { stdout } = await run('git', [...options, ...args], { cwd, env, windowsHide: true, timeout: 90000 })
    return stdout.trim()
  } catch (error) {
    // Git 的原始报错可能包含远程 URL、凭据或本地路径。
    if (error.code === 'ENOENT') throw new Error('无法运行 Git，请检查 Git 是否已安装并加入 PATH')
    if (error.killed) throw new Error('Git 操作超时，请检查网络后重试')
    throw new Error(hint)
  }
}

async function checkEntry (dir) {
  if (!(await stat(join(dir, 'index.js')))?.isFile()) throw new Error('仓库根目录缺少有效的 index.js')
}

async function checkModules (dir) {
  if (await git(dir, ['ls-files', '--', 'node_modules'], '无法检查 DLC 的 node_modules')) {
    throw new Error('仓库已跟踪 node_modules，请先移除版本管理中的依赖目录')
  }
}

export async function cloneDlc (root, { id, url }, load) {
  checkId(id)
  await fs.mkdir(root, { recursive: true })
  const base = await fs.realpath(root)
  const dest = join(base, id)
  const conflict = '目录 ' + id + ' 已存在，请使用 #steam更新DLC 或指定其他目录名'
  if (await stat(dest)) throw new Error(conflict)
  // 临时目录以点开头，不参加启动扫描。检查完成后再将仓库移入目标位置。
  const stage = await fs.mkdtemp(join(base, '.install-'))
  const repo = join(stage, 'repo')
  try {
    await git(stage, ['clone', '--quiet', '--single-branch', '--no-tags', '--', url, 'repo'], '克隆失败，请检查仓库地址、访问权限和网络')
    await checkEntry(repo)
    const packages = await readPackages(repo)
    if (packages) {
      await checkModules(repo)
      const backup = await replacePackages(repo, packages)
      await backup.finish()
    }
    if (await stat(dest)) throw new Error(conflict)
    await fs.rename(repo, dest)
    try {
      if (packages) invalidatePackages(dest)
      await load()
    } catch (error) {
      await fs.rename(dest, repo)
      throw error
    }
  } finally {
    if (dirname(stage) === base && await fs.realpath(stage) === stage) {
      await fs.rm(stage, { recursive: true, force: true, maxRetries: 3 })
    }
  }
}

async function cleanTree (dir) {
  const status = await git(dir, ['status', '--porcelain', '--untracked-files=normal'], '无法检查本地改动')
  // 有些 DLC 没有 .gitignore。仅放过安装器生成的未跟踪目录，已跟踪文件仍检查。
  if (status.split('\n').some(line => line && line !== '?? node_modules/')) {
    throw new Error('检测到本地改动或未跟踪文件，请先处理后再更新')
  }
}

// 在仓库的 .git 下记录提交号和依赖备份名，重启后仍能回退。
function marker (dir) {
  return join(dir, '.git', 'steam-dlc-pending.json')
}

async function restoreCommit (dir, { before, after, branch }) {
  const hint = '无法自动回退，请检查本地修改，原提交为 ' + before.slice(0, 12)
  if (await git(dir, ['rev-parse', '--verify', 'HEAD'], hint) !== after ||
      await git(dir, ['symbolic-ref', 'HEAD'], hint) !== branch) throw new Error(hint)
  await git(dir, ['merge-base', '--is-ancestor', before, after], hint)
  await git(dir, ['reset', '--keep', before], hint)
}

async function readMarker (dir) {
  if (!(await stat(join(dir, '.git')))?.isDirectory() || !(await stat(marker(dir)))?.isFile()) return
  const state = JSON.parse(await fs.readFile(marker(dir), 'utf8'))
  if (![state.before, state.after].every(hash => typeof hash === 'string' && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(hash)) ||
      !state.branch?.startsWith('refs/heads/')) throw new Error('DLC 更新记录无效')
  return state
}

export async function pendingUpdate (root, id) {
  const dir = join(root, id)
  const state = await readMarker(dir)
  if (!state) return
  const backup = state.modules && packageBackup(dir, state.modules)
  const clear = () => fs.rm(marker(dir), { force: true })
  return {
    async finish () {
      await clear()
      await backup?.finish()
    },
    async rollback () {
      await checkRepo(dir)
      await cleanTree(dir)
      await restoreCommit(dir, state)
      await backup?.restore()
      await clear()
      return state.before.slice(0, 8)
    }
  }
}

// 允许修复手动复制的本地扩展。失败时旧代码恢复运行前必须先还原旧依赖。
export async function repairPackages (root, id, reload) {
  checkId(id)
  const dir = join(root, id)
  if (!(await stat(dir))?.isDirectory()) throw new Error('没有找到 DLC 目录')
  await checkEntry(dir)
  const plan = await readPackages(dir)
  if (!plan) return
  if (await stat(join(dir, '.git'))) {
    await checkRepo(dir)
    await checkModules(dir)
  }
  const backup = await replacePackages(dir, plan)
  let restored = false
  const rollback = async () => {
    if (!restored) await backup.restore()
    restored = true
  }
  try {
    await reload(rollback)
  } catch (error) {
    await rollback()
    throw error
  }
  await backup.finish()
  return backup.manager
}

async function checkRepo (dir) {
  // 必须是独立仓库，禁止 Git 向上查找到主插件或机器人的仓库。
  if (!(await stat(dir))?.isDirectory() || !(await stat(join(dir, '.git')))?.isDirectory()) {
    throw new Error('没有独立的 Git 仓库，已跳过')
  }
  const top = await git(dir, ['rev-parse', '--show-toplevel'], '无法确认仓库目录')
  if (await fs.realpath(top) !== await fs.realpath(dir)) throw new Error('仓库目录不匹配')
}

export async function updateCheckout (root, id, reload) {
  checkId(id)
  const dir = join(root, id)
  await checkRepo(dir)
  const origin = await git(dir, ['remote', 'get-url', 'origin'], '找不到 origin 远程仓库')
  repository(origin)
  const branch = await git(dir, ['symbolic-ref', '--quiet', 'HEAD'], '当前未检出本地分支')
  if (!branch.startsWith('refs/heads/')) throw new Error('当前分支无效')
  const head = () => git(dir, ['rev-parse', '--verify', 'HEAD'], '无法读取本地提交')
  await cleanTree(dir)
  const before = await head()
  await git(dir, ['fetch', '--quiet', '--no-tags', '--no-recurse-submodules', 'origin', branch], '拉取失败，请检查网络和远程同名分支')
  const after = await git(dir, ['rev-parse', '--verify', 'FETCH_HEAD^{commit}'], '无法读取远程提交')
  if (before === after) return { changed: false }
  // 远端已经包含在本地历史中时无需更新。双方都有独立提交才是分叉。
  const counts = await git(dir, ['rev-list', '--left-right', '--count', before + '...' + after], '无法比较本地与远端提交')
  if (!/^\d+\s+\d+$/.test(counts)) throw new Error('无法比较本地与远端提交')
  const [ahead, behind] = counts.split(/\s+/).map(Number)
  if (ahead && !behind) return { changed: false, ahead }
  if (ahead || !behind) throw new Error('本地与远端分支已分叉，无法快进更新')
  await cleanTree(dir)
  if (await head() !== before || await git(dir, ['symbolic-ref', 'HEAD'], '分支已变化') !== branch) {
    throw new Error('拉取期间本地分支发生变化，请重试')
  }
  const previous = await readMarker(dir)
  const base = previous?.after === before && previous.branch === branch ? previous.before : before
  const oldPackages = await readPackages(dir)
  await git(dir, ['merge', '--quiet', '--ff-only', '--no-overwrite-ignore', after], '无法快进更新，请检查本地文件冲突')

  // 旧版的 init 可能读取相对路径，必须先恢复文件，再重新启用旧版。
  let restored = false
  let backup
  const rollback = async () => {
    if (restored) return
    await restoreCommit(dir, { before, after, branch })
    await backup?.restore()
    if (previous) await fs.writeFile(marker(dir), JSON.stringify(previous))
    else await fs.rm(marker(dir), { force: true })
    restored = true
  }
  try {
    await checkEntry(dir)
    const packages = await readPackages(dir)
    if (packagesChanged(oldPackages, packages)) {
      await checkModules(dir)
      backup = await replacePackages(dir, packages, join(dir, '.git'))
    }
    // 连续更新尚未启用的版本时，保留最初可用版本的依赖，当前备份只用于本次失败。
    const first = base !== before && previous?.modules
    const modules = first || backup?.name
    await fs.writeFile(marker(dir), JSON.stringify({ before: base, after, branch, modules }))
    await reload(rollback)
    if (first) await backup?.finish()
    return { changed: true }
  } catch (error) {
    await rollback()
    throw new Error('已回退到 ' + before.slice(0, 8) + '，' + error.message)
  }
}
