export const REGISTRY_URL =
  'https://raw.githubusercontent.com/xybot/xybot-components/main/packages/templates'

export const CONFIG_FILE_NAME = 'components.json'

export const DEFAULT_CONFIG = {
  $schema: 'https://xybot-components.vercel.app/schema.json',
  style: 'default',
  tailwind: {
    config: 'tailwind.config.ts',
    css: 'src/styles/globals.css',
    baseColor: 'slate',
    cssVariables: true,
  },
  aliases: {
    components: '@/components',
    utils: '@/lib/utils',
  },
}

export const DEPENDENCIES = {
  base: ['clsx', 'tailwind-merge'],
  button: ['class-variance-authority'],
}

