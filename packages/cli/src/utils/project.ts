import { execa } from 'execa'

import fs from 'fs-extra'
import path from 'path'
import { Config, getConfig } from './get-config'

/**
 * 项目根目录标识文件
 */
const ROOT_MARKERS = ['package.json', 'pnpm-workspace.yaml', 'lerna.json', 'nx.json']

let projectRoot: string | null = null

/**
 * 从当前目录向上查找项目根目录
 * @param startDir 起始目录，默认为 process.cwd()
 * @returns 项目根目录路径
 * @throws 如果找不到项目根目录
 */
export async function getProjectRoot(startDir: string = process.cwd()): Promise<string> {
  if (projectRoot) {
    return projectRoot
  }

  let currentDir = path.resolve(startDir)
  const root = path.parse(currentDir).root

  while (currentDir !== root) {
    // 检查是否存在任意一个标识文件
    for (const marker of ROOT_MARKERS) {
      const markerPath = path.join(currentDir, marker)
      if (fs.existsSync(markerPath)) {
        projectRoot = currentDir
        return projectRoot
      }
    }

    // 向上一级目录
    currentDir = path.dirname(currentDir)
  }

  throw new Error('找不到项目根目录。请确保在一个包含 package.json 的项目中运行此命令。')
}

export async function detectPackageManager(): Promise<'npm' | 'yarn' | 'pnpm' | 'bun'> {
  const cwd = await getProjectRoot()
  if (fs.existsSync(path.join(cwd, 'pnpm-lock.yaml'))) {
    return 'pnpm'
  }
  if (fs.existsSync(path.join(cwd, 'yarn.lock'))) {
    return 'yarn'
  }
  if (fs.existsSync(path.join(cwd, 'bun.lockb'))) {
    return 'bun'
  }
  return 'npm'
}

export async function installDependencies(dependencies: string[]): Promise<void> {
  const cwd = await getProjectRoot()

  const packageManager = await detectPackageManager()

  const commands = {
    npm: ['install', '--save'],
    yarn: ['add'],
    pnpm: ['add'],
    bun: ['add'],
  }

  await execa(packageManager, [...commands[packageManager], ...dependencies], {
    cwd,
    stdio: 'inherit',
  })
}

export function resolveAlias(alias: string): string {
  return alias.replace(/^@\//, 'src/')
}

interface InstalledComponent {
  version: string
  installedAt: string
}

interface TrackingFile {
  installedComponents: Record<string, InstalledComponent>
}

export async function trackInstalledComponents(components: string[]): Promise<void> {
  const projectRoot = await getProjectRoot()
  const trackingFile = path.resolve(projectRoot, '.xybot-components.json')

  let tracking: TrackingFile = { installedComponents: {} }

  if (fs.existsSync(trackingFile)) {
    tracking = await fs.readJson(trackingFile)
  }

  const now = new Date().toISOString()
  for (const component of components) {
    tracking.installedComponents[component] = {
      version: '0.1.0',
      installedAt: now,
    }
  }

  await fs.writeJson(trackingFile, tracking, { spaces: 2 })
}

export async function getTrackingFile(): Promise<TrackingFile> {
  const projectRoot = await getProjectRoot()
  const trackingFile = path.resolve(projectRoot, '.xybot-components.json')
  if (!fs.existsSync(trackingFile)) {
    throw new Error(
      `Tracking file ${trackingFile} not found. No tracking data found. Run 'xybot-ui add' first.`
    )
  }
  return fs.readJson(trackingFile)
}

export async function getDirectories(config?: Config) {
  const projectRoot = await getProjectRoot()
  const resolvedConfig: Config = config ?? (await getConfig())

  // Create directories
  const componentsDir = path.resolve(projectRoot, resolveAlias(resolvedConfig.aliases.components))
  const utilsDir = path.resolve(projectRoot, resolveAlias(resolvedConfig.aliases.utils))

  return { componentsDir, utilsDir }
}
