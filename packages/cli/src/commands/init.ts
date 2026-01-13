import { Command } from 'commander'
import prompts from 'prompts'
import fs from 'fs-extra'
import ora from 'ora'
import {
  logger,
  CONFIG_FILE_NAME,
  DEFAULT_CONFIG,
  getConfig,
  writeConfig,
  getDirectories,
} from '../utils'
import type { Config } from '../utils/get-config'

export const initCommand = new Command()
  .name('init')
  .description('Initialize your project with xybot-ui configuration')
  .option('-y, --yes', 'Skip confirmation prompt', false)
  .action(async (options) => {
    try {
      // Check if config already exists
      const existingConfig = await getConfig()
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
        aliases: {
          components: responses.componentsAlias,
          utils: responses.utilsAlias,
        },
      }

      const spinner = ora('Initializing project...').start()

      try {
        // Write config file to project root
        await writeConfig(config)
        spinner.succeed('Configuration file created.')

        // Create directories
        const { componentsDir, utilsDir } = await getDirectories(config)

        await fs.ensureDir(componentsDir)
        await fs.ensureDir(utilsDir)

        logger.break()
        logger.success('Project initialized successfully!')
        logger.break()
        logger.info('You can now add components using:')
        logger.info('  npx @xybot/components add button')
      } catch (error) {
        spinner.fail('Failed to initialize project.')
        throw error
      }
    } catch (error) {
      logger.error(error)
      process.exit(1)
    }
  })
