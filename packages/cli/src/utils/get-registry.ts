import ora from 'ora'
import { REGISTRY_URL } from './constants'
import { logger } from './logger'

export interface RegistryItem {
  name: string
  description: string
  files: string[]
  dependencies: string[]
  componentDependencies: string[]
  utilsDependencies: string[]
}

export interface Registry {
  version: string
  baseUrl: string
  components: RegistryItem[]
  utils: RegistryItem[]
}

let cachedRegistry: Registry | null = null

/**
 * 获取组件注册表
 * 内置 spinner 和错误处理
 */
export async function getRegistry(): Promise<Registry> {
  if (cachedRegistry) {
    return cachedRegistry
  }

  const spinner = ora('Fetching component registry...').start()

  try {
    const response = await fetch(`${REGISTRY_URL}/registry.json`)

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`)
    }

    cachedRegistry = (await response.json()) as Registry
    spinner.succeed('Registry fetched.')
    return cachedRegistry
  } catch (error) {
    spinner.fail('Failed to fetch registry.')
    throw error
  }
}

export async function getComponent(name: string): Promise<RegistryItem | undefined> {
  const registry = await getRegistry()
  return registry.components.find((c) => c.name === name)
}

export async function getUtil(name: string): Promise<RegistryItem | undefined> {
  const registry = await getRegistry()
  return registry.utils.find((u) => u.name === name)
}

export async function fetchFile(filePath: string): Promise<string> {
  const url = `${REGISTRY_URL}/${filePath}`
  const response = await fetch(url)

  if (!response.ok) {
    throw new Error(`Failed to fetch file: ${filePath}`)
  }

  return response.text()
}
