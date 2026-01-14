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
  .description('初始化项目配置')
  .action(async () => {
    try {
      // 检查配置文件是否已存在
      const existingConfig = await getConfig()
      if (existingConfig) {
        const { overwrite } = await prompts({
          type: 'confirm',
          name: 'overwrite',
          message: `${CONFIG_FILE_NAME} 已存在，是否覆盖？`,
          initial: false,
        })

        if (!overwrite) {
          logger.info('已取消初始化。')
          return
        }
      }

      // 配置选项
      const responses = await prompts(
        [
          {
            type: 'text',
            name: 'componentsAlias',
            message: '请配置组件的导入别名:',
            initial: DEFAULT_CONFIG.aliases.components,
          },
          {
            type: 'text',
            name: 'utilsAlias',
            message: '请配置工具函数的导入别名:',
            initial: DEFAULT_CONFIG.aliases.utils,
          },
        ],
        {
          onCancel: () => {
            logger.error('已取消初始化。')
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

      const spinner = ora('正在初始化项目...').start()

      try {
        // 写入配置文件
        await writeConfig(config)
        spinner.succeed('配置文件创建成功。')

        // 创建目录
        const { componentsDir, utilsDir } = await getDirectories(config)

        await fs.ensureDir(componentsDir)
        await fs.ensureDir(utilsDir)

        logger.break()
        logger.success('项目初始化成功！')
        logger.break()
        logger.info('现在可以使用以下命令添加组件:')
        logger.info('  npx @xybot/components add button')
      } catch (error) {
        spinner.fail('项目初始化失败。')
        throw error
      }
    } catch (error) {
      logger.error(error)
      process.exit(1)
    }
  })
