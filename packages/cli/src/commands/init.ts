import { Command } from 'commander'
import prompts from 'prompts'
import fs from 'fs-extra'
import path from 'path'
import ora from 'ora'
import { execa } from 'execa'
import { logger, CONFIG_FILE_NAME, DEFAULT_CONFIG, getConfig, writeConfig } from '../utils'
import type { Config } from '../utils/get-config'

export const initCommand = new Command()
  .name('init')
  .description('Initialize your project with xybot-ui configuration')
  .option('-y, --yes', 'Skip confirmation prompt', false)
  .option('-c, --cwd <cwd>', 'Working directory', process.cwd())
  .action(async (options) => {
    const cwd = path.resolve(options.cwd)

    // Check if config already exists
    const existingConfig = await getConfig(cwd)
    if (existingConfig && !options.yes) {
      const { overwrite } = await prompts({
        type: 'confirm',
        name: 'overwrite',
        message: `${CONFIG_FILE_NAME} already exists. Overwrite?`,
        initial: false,
      })

      if (!overwrite) {
        logger.info('Initialization cancelled.')
        return
      }
    }

    // Prompt for configuration
    const responses = await prompts(
      [
        {
          type: 'select',
          name: 'style',
          message: 'Which style would you like to use?',
          choices: [
            { title: 'Default', value: 'default' },
            { title: 'New York', value: 'new-york' },
          ],
          initial: 0,
        },
        {
          type: 'text',
          name: 'tailwindConfig',
          message: 'Where is your tailwind.config file?',
          initial: DEFAULT_CONFIG.tailwind.config,
        },
        {
          type: 'text',
          name: 'tailwindCss',
          message: 'Where is your global CSS file?',
          initial: DEFAULT_CONFIG.tailwind.css,
        },
        {
          type: 'confirm',
          name: 'cssVariables',
          message: 'Would you like to use CSS variables for colors?',
          initial: true,
        },
        {
          type: 'text',
          name: 'componentsAlias',
          message: 'Configure the import alias for components:',
          initial: DEFAULT_CONFIG.aliases.components,
        },
        {
          type: 'text',
          name: 'utilsAlias',
          message: 'Configure the import alias for utils:',
          initial: DEFAULT_CONFIG.aliases.utils,
        },
      ],
      {
        onCancel: () => {
          logger.error('Initialization cancelled.')
          process.exit(1)
        },
      }
    )

    const config: Config = {
      $schema: DEFAULT_CONFIG.$schema,
      style: responses.style,
      tailwind: {
        config: responses.tailwindConfig,
        css: responses.tailwindCss,
        baseColor: 'slate',
        cssVariables: responses.cssVariables,
      },
      aliases: {
        components: responses.componentsAlias,
        utils: responses.utilsAlias,
      },
    }

    const spinner = ora('Initializing project...').start()

    try {
      // Write config file
      await writeConfig(cwd, config)
      spinner.succeed('Configuration file created.')

      // Create directories
      const componentsDir = path.resolve(cwd, resolveAlias(config.aliases.components))
      const utilsDir = path.resolve(cwd, resolveAlias(config.aliases.utils))

      await fs.ensureDir(componentsDir)
      await fs.ensureDir(utilsDir)

      // Check and install dependencies
      spinner.start('Installing dependencies...')
      const packageManager = await detectPackageManager(cwd)
      await installDependencies(cwd, packageManager, ['clsx', 'tailwind-merge'])
      spinner.succeed('Dependencies installed.')

      logger.break()
      logger.success('Project initialized successfully!')
      logger.break()
      logger.info('You can now add components using:')
      logger.info('  npx @xybot/components add button')
    } catch (error) {
      spinner.fail('Failed to initialize project.')
      logger.error(error)
      process.exit(1)
    }
  })

function resolveAlias(alias: string): string {
  // Convert @/components to src/components
  return alias.replace(/^@\//, 'src/')
}

async function detectPackageManager(cwd: string): Promise<'npm' | 'yarn' | 'pnpm' | 'bun'> {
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

async function installDependencies(
  cwd: string,
  packageManager: 'npm' | 'yarn' | 'pnpm' | 'bun',
  dependencies: string[]
): Promise<void> {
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

