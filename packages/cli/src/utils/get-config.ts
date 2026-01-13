import fs from 'fs-extra'
import path from 'path'
import { z } from 'zod'
import { CONFIG_FILE_NAME } from './constants'
import { getProjectRoot } from './project'

const configSchema = z.object({
  aliases: z.object({
    components: z.string(),
    utils: z.string(),
  }),
})

export type Config = z.infer<typeof configSchema>

export async function getConfig(): Promise<Config> {
  const projectRoot = await getProjectRoot()
  const configPath = path.resolve(projectRoot, CONFIG_FILE_NAME)

  if (!fs.existsSync(configPath)) {
    throw new Error(`Configuration file ${CONFIG_FILE_NAME} not found. No configuration found. Run 'xybot-ui init' first.`)
  }

  try {
    const configContent = await fs.readJson(configPath)
    return configSchema.parse(configContent)
  } catch (error) {
    throw new Error(`Invalid configuration in ${CONFIG_FILE_NAME}`)
  }
}

export async function writeConfig(config: Config): Promise<void> {
  const projectRoot = await getProjectRoot()
  const configPath = path.resolve(projectRoot, CONFIG_FILE_NAME)
  await fs.writeJson(configPath, config, { spaces: 2 })
}
