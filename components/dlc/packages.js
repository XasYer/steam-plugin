import { spawn } from 'node:child_process'
import { constants, promises as fs } from 'node:fs'
import { basename, delimiter, dirname, join, resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import YAML from 'yaml'
import { invalidatePackages } from './loader.js'
import { stat } from './paths.js'

const locks = new Map([
  ['npm-shrinkwrap.json', 'npm'],
  ['package-lock.json', 'npm'],
  ['pnpm-lock.yaml', 'pnpm'],
  ['yarn.lock', 'yarn']
])
const timeout = 120000
const windows = process.platform === 'win32'

async function readFile (dir, name) {
  const path = join(dir, name)
  const info = await stat(path)
  if (!info) return
  if (!info.isFile()) throw new Error(name + ' 必须是普通文件')
  return fs.readFile(path, 'utf8')
}

// 仅比较会影响运行时安装结果的字段。版本、说明和脚本变化不应导致重复下载。
export async function readPackages (dir) {
  const source = await readFile(dir, 'package.json')
  if (source === undefined) return
  let pkg
  try {
    pkg = JSON.parse(source.replace(/^\uFEFF/, ''))
    if (!pkg || typeof pkg !== 'object' || Array.isArray(pkg)) throw new Error()
  } catch {
    throw new Error('DLC 的 package.json 格式无效')
  }
  const runtime = {}
  for (const key of ['dependencies', 'optionalDependencies']) {
    const deps = pkg[key]
    if (deps === undefined) continue
    if (!deps || typeof deps !== 'object' || Array.isArray(deps) || Object.values(deps).some(v => typeof v !== 'string')) {
      throw new Error('package.json 中的 ' + key + ' 格式无效')
    }
    if (Object.keys(deps).length) runtime[key] = deps
  }
  if (!Object.keys(runtime).length) return

  let lock
  for (const [name, manager] of locks) {
    if (lock?.manager === manager) continue // npm-shrinkwrap.json 优先。
    const content = await readFile(dir, name)
    if (content === undefined) continue
    if (lock) throw new Error('DLC 存在多个包管理器的锁文件，请只保留一种')
    lock = { name, manager, content, modern: manager === 'yarn' && /^__metadata:/m.test(content) }
  }
  const manager = lock?.manager || 'pnpm'
  for (const key of ['peerDependencies', 'peerDependenciesMeta', 'overrides', 'resolutions']) {
    if (pkg[key]) runtime[key] = pkg[key]
  }
  if (pkg.pnpm?.overrides) runtime.pnpm = { overrides: pkg.pnpm.overrides }
  // 锁文件可能需要校验开发依赖，但这些依赖不会安装到磁盘。
  const manifest = { name: pkg.name, version: pkg.version, private: true, ...runtime }
  if (lock) manifest.devDependencies = pkg.devDependencies
  return { manager, manifest, inputs: { runtime, lock } }
}

export function packagesChanged (before, after) {
  return !isDeepStrictEqual(before?.inputs, after?.inputs)
}

// 不执行包管理器探测版本，避免触发 Corepack 下载。Windows 还需识别 .cmd 包装器。
async function onPath (cwd, name) {
  const extensions = windows
    ? (process.env.PATHEXT || '.COM;.EXE;.BAT;.CMD').split(delimiter).filter(ext => /^\.(com|exe|bat|cmd)$/i.test(ext))
    : ['']
  for (const entry of (process.env.PATH || '').split(delimiter)) {
    if (!entry) continue
    const dir = windows ? entry.replace(/^"|"$/g, '') : entry
    for (const ext of extensions) {
      const file = resolve(cwd, dir, name + ext)
      try {
        if (!(await fs.stat(file)).isFile()) continue
        if (!windows) await fs.access(file, constants.X_OK)
        return true
      } catch (error) {
        if (!['ENOENT', 'ENOTDIR', 'EACCES', 'EPERM'].includes(error.code)) throw error
      }
    }
  }
  return false
}

// 只在无锁且找不到 pnpm 时选择 npm。已启动的安装失败不能换工具重试。
async function selectManager (cwd, plan) {
  if (plan.inputs.lock || await onPath(cwd, 'pnpm')) return plan.manager
  if (await onPath(cwd, 'npm')) return 'npm'
  throw new Error('未找到 pnpm 或 npm，请将其中一个安装到机器人可用的 PATH')
}

// Yarn 的 workspaces focus 不会像 install --immutable 那样校验直接依赖。
function checkYarnLock (content, manifest) {
  let root
  try {
    const entries = YAML.parse(content, { logLevel: 'silent' })
    root = Object.values(entries).find(item => item?.resolution?.endsWith('@workspace:.'))
  } catch {
    throw new Error('DLC 的 yarn.lock 格式无效')
  }
  const deps = { ...manifest.dependencies, ...manifest.optionalDependencies }
  for (const [name, version] of Object.entries(deps)) {
    const range = root?.dependencies?.[name]
    if (typeof range !== 'string' || range.replace(/^npm:/, '') !== version.replace(/^npm:/, '')) {
      throw new Error('yarn.lock 锁文件与 package.json 生产依赖不一致')
    }
  }
}

// 参数均为固定值。聊天文本、仓库名和 package.json 里的脚本都不能进入命令行。
function command (manager, lock, env) {
  if (manager === 'pnpm') {
    return ['install', '--prod', '--ignore-scripts', '--ignore-pnpmfile', '--ignore-workspace',
      lock ? '--frozen-lockfile' : '--no-lockfile', '--config.node-linker=hoisted']
  }
  if (manager === 'yarn') {
    if (lock.modern) {
      env.YARN_NODE_LINKER = 'node-modules'
      env.YARN_ENABLE_SCRIPTS = 'false'
      env.YARN_ENABLE_IMMUTABLE_INSTALLS = 'true'
      return ['workspaces', 'focus', '--production']
    }
    return ['install', '--production=true', '--ignore-scripts', '--frozen-lockfile', '--non-interactive', '--no-default-rc']
  }
  if (manager !== 'npm') throw new Error('不支持的 DLC 包管理器')
  const args = lock ? ['ci'] : ['install', '--no-package-lock']
  return [...args, '--omit=dev', '--ignore-scripts', '--workspaces=false', '--no-audit', '--no-fund']
}

// 只反馈预定义提示，避免包管理器原始输出中的路径、软件源地址和凭据进入聊天。
function failureHint (code, output) {
  if (code === 9009 || /not recognized as|command not found/i.test(output)) return '请确认包管理器已安装并加入 PATH'
  if (/ENOTFOUND|EAI_AGAIN|ECONNRESET|ETIMEDOUT|ECONNREFUSED/i.test(output)) return '请检查网络和软件源'
  if (/EACCES|EPERM|EBUSY/i.test(output)) return '请检查文件权限或占用情况'
  if (/ENOSPC/.test(output)) return '请检查可用磁盘空间'
  if (/frozen.lockfile|outdated.lockfile|in sync|YN0028/i.test(output)) return '请检查锁文件与依赖声明是否一致'
  return '请检查包管理器是否可用、版本是否兼容，以及依赖声明和锁文件'
}

function runManager (cwd, manager, lock) {
  const env = {
    ...process.env, CI: 'true', NODE_ENV: 'production', npm_config_ignore_scripts: 'true',
    YARN_IGNORE_PATH: '1', COREPACK_ENABLE_DOWNLOAD_PROMPT: '0', GIT_TERMINAL_PROMPT: '0'
  }
  // 宿主可能由包管理器启动，不能继承它的全局安装目标或工作区选择。
  for (const key of Object.keys(env)) {
    if (/^(?:npm_config_(?:prefix|global|workspace|workspaces|modules_dir|include)|yarn_modules_folder)$/i.test(key)) delete env[key]
  }
  const args = command(manager, lock, env)
  return new Promise((resolve, reject) => {
    // Windows 的 npm/pnpm/yarn 通常是 .cmd 包装器。只在隔离的临时目录内运行。
    const proc = windows
      ? [process.env.ComSpec || 'cmd.exe', ['/d', '/c', manager, ...args]]
      : [manager, args]
    const child = spawn(...proc, { cwd, env, windowsHide: true, detached: !windows, stdio: ['ignore', 'pipe', 'pipe'] })
    let timedOut = false
    let diagnostic = ''
    const collect = chunk => { diagnostic = (diagnostic + chunk).slice(-4096) }
    child.stdout.on('data', collect)
    child.stderr.on('data', collect)
    const timer = setTimeout(() => {
      timedOut = true
      if (windows) {
        const kill = spawn('taskkill.exe', ['/pid', String(child.pid), '/t', '/f'], { windowsHide: true, stdio: 'ignore' })
        kill.on('error', () => child.kill())
      } else {
        try { process.kill(-child.pid, 'SIGKILL') } catch { child.kill('SIGKILL') }
      }
    }, timeout)
    child.on('error', () => {
      clearTimeout(timer)
      reject(new Error('无法运行 ' + manager + '，请检查是否已安装并加入 PATH'))
    })
    child.on('close', code => {
      clearTimeout(timer)
      if (timedOut) return reject(new Error(manager + ' 安装依赖超时（' + timeout / 1000 + ' 秒）'))
      if (code === 0) return resolve()
      reject(new Error(manager + ' 安装依赖失败，' + failureHint(code, diagnostic)))
    })
  })
}

async function modulesExist (dir) {
  const info = await stat(join(dir, 'node_modules'))
  if (info && !info.isDirectory()) throw new Error('DLC 的 node_modules 必须是独立目录')
  return !!info
}

// Git 更新将备份放在自己的 .git 内，停用期间重启也可以在首次启用失败时恢复。
export function packageBackup (dir, name, parent = join(dir, '.git')) {
  if (typeof name !== 'string' || !/^\.steam-dlc-modules-[a-zA-Z0-9]{6}$/.test(name)) throw new Error('DLC 依赖备份名称无效')
  const path = join(parent, name)
  const modules = join(dir, 'node_modules')
  const saved = join(path, 'node_modules')
  const finish = () => fs.rm(path, { recursive: true, force: true, maxRetries: 3 })
  return {
    name, saved, finish,
    async restore () {
      if (!(await stat(path))?.isDirectory()) throw new Error('找不到 DLC 的旧依赖备份')
      const current = join(path, 'replacement')
      const hasNew = await modulesExist(dir)
      if (hasNew) await fs.rename(modules, current)
      try {
        if (await modulesExist(path)) await fs.rename(saved, modules)
      } catch (error) {
        if (hasNew) await fs.rename(current, modules)
        throw error
      }
      invalidatePackages(dir)
      await finish()
    }
  }
}

// 在同一磁盘的空目录中准备依赖，避免读取 DLC 自带的包管理器配置和执行钩子。
// 包管理器只接触清单副本，不改动仓库里的清单、锁文件和正在运行的依赖。
export async function replacePackages (dir, plan, parent = dir) {
  const installed = await modulesExist(dir)
  const work = await fs.mkdtemp(join(dirname(dir), '.install-deps-'))
  try {
    const manager = plan && await selectManager(work, plan)
    if (plan) {
      const { manifest, inputs: { lock } } = plan
      if (lock?.modern) checkYarnLock(lock.content, manifest)
      await fs.writeFile(join(work, 'package.json'), JSON.stringify(manifest))
      if (lock) await fs.writeFile(join(work, lock.name), lock.content)
      await runManager(work, manager, lock)
      if (manifest.dependencies && !await modulesExist(work)) throw new Error(manager + ' 未生成 node_modules')
    }

    const path = await fs.mkdtemp(join(parent, '.steam-dlc-modules-'))
    const backup = packageBackup(dir, basename(path), parent)
    const target = join(dir, 'node_modules')
    try {
      if (installed) await fs.rename(target, backup.saved)
    } catch (error) {
      await backup.finish()
      throw error
    }
    try {
      if (plan && await modulesExist(work)) await fs.rename(join(work, 'node_modules'), target)
    } catch (error) {
      await backup.restore()
      throw error
    }
    invalidatePackages(dir)
    return { ...backup, manager }
  } finally {
    await fs.rm(work, { recursive: true, force: true, maxRetries: 3 })
  }
}
