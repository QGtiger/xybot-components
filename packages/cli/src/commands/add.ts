import { Command } from 'commander'
import prompts from 'prompts'
import fs from 'fs-extra'
import path from 'path'
import ora from 'ora'
import { execa } from 'execa'
import {
  logger,
  getConfig,
  getRegistry,
  getComponent,
  getUtil,
  fetchFile,
} from '../utils'

export const addCommand = new Command()
  .name('add')
  .description('Add a component to your project')
  .argument('[components...]', 'Components to add')
  .option('-y, --yes', 'Skip confirmation prompt', false)
  .option('-o, --overwrite', 'Overwrite existing files', false)
  .option('-c, --cwd <cwd>', 'Working directory', process.cwd())
  .option('-a, --all', 'Add all available components', false)
  .action(async (components: string[], options) => {
    const cwd = path.resolve(options.cwd)

    // Check for config
    const config = await getConfig(cwd)
    if (!config) {
      logger.error('No configuration found. Run `xybot-ui init` first.')
      process.exit(1)
    }

    // Get registry
    const spinner = ora('Fetching component registry...').start()
    let registry
    try {
      registry = await getRegistry()
      spinner.succeed('Registry fetched.')
    } catch (error) {
      spinner.fail('Failed to fetch registry.')
      logger.error(error)
      process.exit(1)
    }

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

    // Collect all dependencies
    const allDependencies = new Set<string>()
    const allFiles: { remotePath: string; localPath: string; type: 'component' | 'util' }[] = []
    const processedUtils = new Set<string>()

    for (const componentName of componentsToAdd) {
      const component = await getComponent(componentName)
      if (!component) continue

      // Add npm dependencies
      component.dependencies.forEach((dep) => allDependencies.add(dep))

      // Add component files
      for (const file of component.files) {
        const localPath = resolveComponentPath(config.aliases.components, componentName, file)
        allFiles.push({ remotePath: file, localPath, type: 'component' })
      }

      // Process registry dependencies (utils)
      for (const utilName of component.registryDependencies) {
        if (processedUtils.has(utilName)) continue
        processedUtils.add(utilName)

        const util = await getUtil(utilName)
        if (!util) continue

        util.dependencies.forEach((dep) => allDependencies.add(dep))

        for (const file of util.files) {
          const localPath = resolveUtilPath(config.aliases.utils, file)
          allFiles.push({ remotePath: file, localPath, type: 'util' })
        }
      }
    }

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

    // Install dependencies
    if (allDependencies.size > 0) {
      spinner.start('Installing dependencies...')
      try {
        const packageManager = await detectPackageManager(cwd)
        await installDependencies(cwd, packageManager, Array.from(allDependencies))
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
      for (const { remotePath, localPath, type } of allFiles) {
        const fullPath = path.resolve(cwd, localPath)

        // Check if file exists
        if (fs.existsSync(fullPath) && !options.overwrite) {
          logger.warn(`File exists, skipping: ${localPath}`)
          continue
        }

        // Fetch file content
        const content = await fetchFile(remotePath)

        // Transform imports
        const transformedContent = transformImports(content, config.aliases, type)

        // Ensure directory exists
        await fs.ensureDir(path.dirname(fullPath))

        // Write file
        await fs.writeFile(fullPath, transformedContent, 'utf-8')
      }
      spinner.succeed('Components added successfully!')

      // Track installed components
      await trackInstalledComponents(cwd, componentsToAdd)

      logger.break()
      logger.success('Done! You can now use the components in your project.')
    } catch (error) {
      spinner.fail('Failed to add components.')
      logger.error(error)
      process.exit(1)
    }
  })

function resolveComponentPath(
  componentAlias: string,
  componentName: string,
  filePath: string
): string {
  // Convert @/components to src/components
  const basePath = componentAlias.replace(/^@\//, 'src/')
  const fileName = path.basename(filePath)

  // components/button/button.tsx -> src/components/ui/button.tsx
  if (fileName.includes('.stories.')) {
    return '' // Skip stories files for production
  }

  if (fileName === 'index.ts') {
    return '' // Skip index files, we'll create our own
  }

  return path.join(basePath, 'ui', `${componentName}.tsx`)
}

function resolveUtilPath(utilAlias: string, filePath: string): string {
  // Convert @/lib/utils to src/lib/utils
  const basePath = utilAlias.replace(/^@\//, 'src/')
  const fileName = path.basename(filePath)

  // utils/cn.ts -> src/lib/utils.ts (combine all utils)
  if (fileName === 'cn.ts') {
    return `${basePath}.ts`
  }

  return path.join(path.dirname(basePath), fileName)
}

function transformImports(
  content: string,
  aliases: { components: string; utils: string },
  type: 'component' | 'util'
): string {
  // Transform @/ imports to user's configured aliases
  let transformed = content

  // Replace @/utils imports
  transformed = transformed.replace(
    /from ['"]@\/utils['"]/g,
    `from '${aliases.utils}'`
  )

  transformed = transformed.replace(
    /from ['"]@\/utils\/([^'"]+)['"]/g,
    `from '${aliases.utils}'`
  )

  return transformed
}

async function trackInstalledComponents(cwd: string, components: string[]): Promise<void> {
  const trackingFile = path.resolve(cwd, '.xybot-components.json')

  let tracking: { installedComponents: Record<string, { version: string; installedAt: string }> } =
    { installedComponents: {} }

  if (fs.existsSync(trackingFile)) {
    tracking = await fs.readJson(trackingFile)
  }

  const now = new Date().toISOString()
  for (const component of components) {
    tracking.installedComponents[component] = {
      version: '0.1.0',
      installedAt: now,
    }
  }

  await fs.writeJson(trackingFile, tracking, { spaces: 2 })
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

