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
  .description('Add a component to your project')
  .argument('[components...]', 'Components to add')
  .option('-y, --yes', 'Skip confirmation prompt', false)
  .option('-o, --overwrite', 'Overwrite existing files', false)
  .option('-a, --all', 'Add all available components', false)
  .action(async (components: string[], options) => {
    // Check for config
    const config = await getConfig()

    // Get registry
    const registry = await getRegistry()

    // Determine components to add
    let componentsToAdd = components

    if (options.all) {
      componentsToAdd = registry.components.map((c) => c.name)
    }

    if (componentsToAdd.length === 0) {
      // Interactive selection
      const { selectedComponents } = await prompts({
        type: 'multiselect',
        name: 'selectedComponents',
        message: 'Which components would you like to add?',
        choices: registry.components.map((c) => ({
          title: c.name,
          value: c.name,
          description: c.description,
        })),
        min: 1,
      })

      if (!selectedComponents || selectedComponents.length === 0) {
        logger.info('No components selected.')
        return
      }

      componentsToAdd = selectedComponents
    }

    // Validate components exist
    const invalidComponents = componentsToAdd.filter(
      (name) => !registry.components.find((c) => c.name === name)
    )

    if (invalidComponents.length > 0) {
      logger.error(`Invalid components: ${invalidComponents.join(', ')}`)
      logger.info(`Available components: ${registry.components.map((c) => c.name).join(', ')}`)
      process.exit(1)
    }

    // Collect all files and dependencies
    const collector = createDependencyCollector(config)

    for (const componentName of componentsToAdd) {
      const component = await getComponent(componentName)
      if (component) {
        await collector.processItem(component, 'component')
      }
    }

    const { allDependencies, allFiles } = collector.getResult()

    // Confirm installation
    if (!options.yes) {
      logger.break()
      logger.info('The following will be installed:')
      logger.info(`  Components: ${componentsToAdd.join(', ')}`)
      if (allDependencies.size > 0) {
        logger.info(`  Dependencies: ${Array.from(allDependencies).join(', ')}`)
      }
      logger.break()

      const { confirm } = await prompts({
        type: 'confirm',
        name: 'confirm',
        message: 'Proceed with installation?',
        initial: true,
      })

      if (!confirm) {
        logger.info('Installation cancelled.')
        return
      }
    }

    const spinner = ora('Adding components...').start()

    // Install dependencies
    if (allDependencies.size > 0) {
      spinner.start('Installing dependencies...')
      try {
        await installDependencies(Array.from(allDependencies))
        spinner.succeed('Dependencies installed.')
      } catch (error) {
        spinner.fail('Failed to install dependencies.')
        logger.error(error)
        process.exit(1)
      }
    }

    // Download and write files
    spinner.start('Adding components...')
    try {
      for (const { remotePath, localPath } of allFiles) {
        // Check if file exists
        if (fs.existsSync(localPath) && !options.overwrite) {
          logger.warn(`File exists, skipping: ${localPath}`)
          continue
        }

        // Fetch file content
        const content = await fetchFile(remotePath)

        // Transform imports
        const transformedContent = transformImports(content, config.aliases)

        // Ensure directory exists
        await fs.ensureDir(path.dirname(localPath))

        // Write file
        await fs.writeFile(localPath, transformedContent, 'utf-8')
      }
      spinner.succeed('Components added successfully!')

      // Track installed components
      await trackInstalledComponents(componentsToAdd)

      logger.break()
      logger.success('Done! You can now use the components in your project.')
    } catch (error) {
      spinner.fail('Failed to add components.')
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

    // Add npm dependencies
    item.dependencies.forEach((dep) => allDependencies.add(dep))

    // Add files
    for (const file of item.files) {
      if (file.includes('.stories.')) continue
      const localPath = await transformPath(file, config.aliases)
      allFiles.push({ remotePath: file, localPath })
    }

    // Process componentDependencies
    for (const dep of item.componentDependencies) {
      const component = await getComponent(dep)
      if (component) {
        await processItem(component, 'component')
      }
    }

    // Process utilsDependencies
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
