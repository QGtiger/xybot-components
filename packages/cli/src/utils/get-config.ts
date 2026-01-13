import fs from 'fs-extra'
import path from 'path'
import { z } from 'zod'
import { CONFIG_FILE_NAME } from './constants'

const configSchema = z.object({
  $schema: z.string().optional(),
  style: z.string().default('default'),
  tailwind: z.object({
    config: z.string(),
    css: z.string(),
    baseColor: z.string().optional(),
    cssVariables: z.boolean().default(true),
  }),
  aliases: z.object({
    components: z.string(),
    utils: z.string(),
  }),
})

export type Config = z.infer<typeof configSchema>

export async function getConfig(cwd: string): Promise<Config | null> {
  const configPath = path.resolve(cwd, CONFIG_FILE_NAME)

  if (!fs.existsSync(configPath)) {
    return null
  }

  try {
    const configContent = await fs.readJson(configPath)
    return configSchema.parse(configContent)
  } catch (error) {
    throw new Error(`Invalid configuration in ${CONFIG_FILE_NAME}`)
  }
}

export async function writeConfig(cwd: string, config: Config): Promise<void> {
  const configPath = path.resolve(cwd, CONFIG_FILE_NAME)
  await fs.writeJson(configPath, config, { spaces: 2 })
}

