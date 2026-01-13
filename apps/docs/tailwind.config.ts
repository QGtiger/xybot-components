import type { Config } from 'tailwindcss'
import baseConfig from '../../tailwind.config'

const config: Config = {
  ...baseConfig,
  content: [
    '../../packages/templates/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
    './.storybook/**/*.{ts,tsx}',
  ],
}

export default config

