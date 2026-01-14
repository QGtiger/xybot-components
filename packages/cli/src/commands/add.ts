import { Command } from 'commander'
import prompts from 'prompts'
import fs from 'fs-extra'
import path from 'path'
import ora from 'ora'
import {
  logger,
  getConfig,
  getRegistry,
  getComponent,
  getUtil,
  fetchFile,
  getProjectRoot,
  resolveAlias,
  installDependencies,
  trackInstalledComponents,
} from '../utils'
import type { RegistryItem } from '../utils/get-registry'
import type { Config } from '../utils/get-config'

export const addCommand = new Command()
  .name('add')
  .description('添加组件到你的项目')
  .argument('[components...]', '要添加的组件')
  .option('-y, --yes', '跳过确认提示', false)
  .option('-o, --overwrite', '覆盖已存在的文件', false)
  .option('-a, --all', '添加所有可用组件', false)
  .action(async (components: string[], options) => {
    // 检查配置
    const config = await getConfig()

    // 获取注册表
    const registry = await getRegistry()

    // 确定要添加的组件
    let componentsToAdd = components

    if (options.all) {
      componentsToAdd = registry.components.map((c) => c.name)
    }

    if (componentsToAdd.length === 0) {
      // 交互式选择
      const { selectedComponents } = await prompts({
        type: 'multiselect',
        name: 'selectedComponents',
        message: '请选择要添加的组件：',
        choices: registry.components.map((c) => ({
          title: c.name,
          value: c.name,
          description: c.description,
        })),
        min: 1,
      })

      if (!selectedComponents || selectedComponents.length === 0) {
        logger.info('未选择任何组件。')
        return
      }

      componentsToAdd = selectedComponents
    }

    // 验证组件是否存在
    const invalidComponents = componentsToAdd.filter(
      (name) => !registry.components.find((c) => c.name === name)
    )

    if (invalidComponents.length > 0) {
      logger.error(`无效的组件：${invalidComponents.join(', ')}`)
      logger.info(`可用的组件：${registry.components.map((c) => c.name).join(', ')}`)
      process.exit(1)
    }

    // 收集所有文件和依赖
    const collector = createDependencyCollector(config)

    for (const componentName of componentsToAdd) {
      const component = await getComponent(componentName)
      if (component) {
        await collector.processItem(component, 'component')
      }
    }

    const { allDependencies, allFiles } = collector.getResult()

    // 确认安装
    if (!options.yes) {
      logger.break()
      logger.info('即将安装以下内容：')
      logger.info(`  组件：${componentsToAdd.join(', ')}`)
      if (allDependencies.size > 0) {
        logger.info(`  依赖：${Array.from(allDependencies).join(', ')}`)
      }
      logger.break()

      const { confirm } = await prompts({
        type: 'confirm',
        name: 'confirm',
        message: '是否继续安装？',
        initial: true,
      })

      if (!confirm) {
        logger.info('安装已取消。')
        return
      }
    }

    const spinner = ora('正在添加组件...').start()

    // 安装依赖
    if (allDependencies.size > 0) {
      spinner.start('正在安装依赖...')
      try {
        await installDependencies(Array.from(allDependencies))
        spinner.succeed('依赖安装完成。')
      } catch (error) {
        spinner.fail('依赖安装失败。')
        logger.error(error)
        process.exit(1)
      }
    }

    // 下载并写入文件
    spinner.start('正在添加组件...')
    try {
      for (const { remotePath, localPath } of allFiles) {
        // 检查文件是否存在
        if (fs.existsSync(localPath) && !options.overwrite) {
          logger.warn(`文件已存在，跳过：${localPath}`)
          continue
        }

        // 获取文件内容
        const content = await fetchFile(remotePath)

        // 转换导入路径
        const transformedContent = transformImports(content, config.aliases)

        // 确保目录存在
        await fs.ensureDir(path.dirname(localPath))

        // 写入文件
        await fs.writeFile(localPath, transformedContent, 'utf-8')
      }
      spinner.succeed('组件添加成功！')

      // 追踪已安装的组件
      await trackInstalledComponents(componentsToAdd)

      logger.break()
      logger.success('完成！现在可以在项目中使用这些组件了。')
    } catch (error) {
      spinner.fail('组件添加失败。')
      logger.error(error)
      process.exit(1)
    }
  })

/**
 * 创建依赖收集器
 */
function createDependencyCollector(config: Config) {
  const allDependencies = new Set<string>()
  const allFiles: { remotePath: string; localPath: string }[] = []
  const processedComponents = new Set<string>()
  const processedUtils = new Set<string>()

  async function processItem(item: RegistryItem, type: 'component' | 'util') {
    const processedSet = type === 'component' ? processedComponents : processedUtils
    if (processedSet.has(item.name)) return
    processedSet.add(item.name)

    // 添加 npm 依赖
    item.dependencies.forEach((dep) => allDependencies.add(dep))

    // 添加文件
    for (const file of item.files) {
      if (file.includes('.stories.')) continue
      const localPath = await transformPath(file, config.aliases)
      allFiles.push({ remotePath: file, localPath })
    }

    // 处理组件依赖
    for (const dep of item.componentDependencies) {
      const component = await getComponent(dep)
      if (component) {
        await processItem(component, 'component')
      }
    }

    // 处理工具依赖
    for (const dep of item.utilsDependencies) {
      const util = await getUtil(dep)
      if (util) {
        await processItem(util, 'util')
      }
    }
  }

  return {
    processItem,
    getResult: () => ({ allDependencies, allFiles }),
  }
}

/**
 * 转换文件路径
 */
async function transformPath(filePath: string, aliases: { components: string; utils: string }) {
  const workspaceRoot = await getProjectRoot()
  const componentsBase = path.resolve(workspaceRoot, resolveAlias(aliases.components))
  const utilsBase = path.resolve(workspaceRoot, resolveAlias(aliases.utils))

  if (filePath.startsWith('components/')) {
    return filePath.replace('components/', `${componentsBase}/`)
  }

  if (filePath.startsWith('utils/')) {
    return filePath.replace('utils/', `${utilsBase}/`)
  }

  return filePath
}

/**
 * 转换导入路径
 */
function transformImports(content: string, aliases: { components: string; utils: string }): string {
  let transformed = content

  transformed = transformed.replace(
    /from ['"]@\/utils\/([^'"]+)['"]/g,
    (_, subPath) => `from '${aliases.utils}/${subPath}'`
  )

  transformed = transformed.replace(
    /from ['"]@\/components\/([^'"]+)['"]/g,
    (_, subPath) => `from '${aliases.components}/${subPath}'`
  )

  return transformed
}
