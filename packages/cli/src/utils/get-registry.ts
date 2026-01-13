import { REGISTRY_URL } from './constants'

interface UtilItem {
  name: string
  description: string
  files: string[]
  dependencies: string[]
}

interface ComponentItem {
  name: string
  description: string
  files: string[]
  dependencies: string[]
  devDependencies: string[]
  registryDependencies: string[]
}

interface Registry {
  version: string
  baseUrl: string
  utils: UtilItem[]
  styles: { name: string; description: string; files: string[] }[]
  tokens: { name: string; description: string; files: string[] }[]
  components: ComponentItem[]
}

let cachedRegistry: Registry | null = null

export async function getRegistry(): Promise<Registry> {
  if (cachedRegistry) {
    return cachedRegistry
  }

  const response = await fetch(`${REGISTRY_URL}/registry.json`)

  if (!response.ok) {
    throw new Error(`Failed to fetch registry: ${response.statusText}`)
  }

  cachedRegistry = (await response.json()) as Registry
  return cachedRegistry
}

export async function getComponent(name: string): Promise<ComponentItem | undefined> {
  const registry = await getRegistry()
  return registry.components.find((c) => c.name === name)
}

export async function getUtil(name: string): Promise<UtilItem | undefined> {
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

