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

interface InstalledComponent {
  version: string
  installedAt: string
}

interface TrackingFile {
  installedComponents: Record<string, InstalledComponent>
}

export const updateCommand = new Command()
  .name('update')
  .description('Update installed components to the latest version')
  .argument('[components...]', 'Components to update')
  .option('-y, --yes', 'Skip confirmation prompt', false)
  .option('-c, --cwd <cwd>', 'Working directory', process.cwd())
  .option('-a, --all', 'Update all installed components', false)
  .action(async (components: string[], options) => {
    const cwd = path.resolve(options.cwd)

    // Check for config
    const config = await getConfig(cwd)
    if (!config) {
      logger.error('No configuration found. Run `xybot-ui init` first.')
      process.exit(1)
    }

    // Get installed components
    const trackingFile = path.resolve(cwd, '.xybot-components.json')
    if (!fs.existsSync(trackingFile)) {
      logger.error('No installed components found.')
      process.exit(1)
    }

    const tracking: TrackingFile = await fs.readJson(trackingFile)
    const installedComponents = Object.keys(tracking.installedComponents)

    if (installedComponents.length === 0) {
      logger.info('No components installed.')
      return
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

    // Determine components to update
    let componentsToUpdate = components

    if (options.all) {
      componentsToUpdate = installedComponents
    }

    if (componentsToUpdate.length === 0) {
      // Interactive selection
      const { selectedComponents } = await prompts({
        type: 'multiselect',
        name: 'selectedComponents',
        message: 'Which components would you like to update?',
        choices: installedComponents.map((name) => {
          const info = tracking.installedComponents[name]
          return {
            title: name,
            value: name,
            description: `Installed: ${info.version} (${new Date(info.installedAt).toLocaleDateString()})`,
          }
        }),
        min: 1,
      })

      if (!selectedComponents || selectedComponents.length === 0) {
        logger.info('No components selected.')
        return
      }

      componentsToUpdate = selectedComponents
    }

    // Validate components are installed
    const notInstalled = componentsToUpdate.filter((name) => !installedComponents.includes(name))
    if (notInstalled.length > 0) {
      logger.error(`Components not installed: ${notInstalled.join(', ')}`)
      logger.info('Use `xybot-ui add` to install new components.')
      process.exit(1)
    }

    // Check for updates
    const updates: { name: string; currentVersion: string; newVersion: string }[] = []

    for (const componentName of componentsToUpdate) {
      const component = registry.components.find((c) => c.name === componentName)
      if (!component) continue

      const installed = tracking.installedComponents[componentName]
      if (installed.version !== registry.version) {
        updates.push({
          name: componentName,
          currentVersion: installed.version,
          newVersion: registry.version,
        })
      }
    }

    if (updates.length === 0) {
      logger.info('All selected components are up to date.')
      return
    }

    // Confirm update
    if (!options.yes) {
      logger.break()
      logger.info('The following components will be updated:')
      for (const update of updates) {
        logger.info(`  ${update.name}: ${update.currentVersion} → ${update.newVersion}`)
      }
      logger.break()

      const { confirm } = await prompts({
        type: 'confirm',
        name: 'confirm',
        message: 'Proceed with update? This will overwrite existing files.',
        initial: true,
      })

      if (!confirm) {
        logger.info('Update cancelled.')
        return
      }
    }

    // Perform update
    spinner.start('Updating components...')

    try {
      const allDependencies = new Set<string>()
      const processedUtils = new Set<string>()

      for (const update of updates) {
        const component = await getComponent(update.name)
        if (!component) continue

        // Add npm dependencies
        component.dependencies.forEach((dep) => allDependencies.add(dep))

        // Download and update component files
        for (const file of component.files) {
          const localPath = resolveComponentPath(config.aliases.components, update.name, file)
          if (!localPath) continue

          const fullPath = path.resolve(cwd, localPath)
          const content = await fetchFile(file)
          const transformedContent = transformImports(content, config.aliases)

          await fs.ensureDir(path.dirname(fullPath))
          await fs.writeFile(fullPath, transformedContent, 'utf-8')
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
            const fullPath = path.resolve(cwd, localPath)
            const content = await fetchFile(file)

            await fs.ensureDir(path.dirname(fullPath))
            await fs.writeFile(fullPath, content, 'utf-8')
          }
        }

        // Update tracking
        tracking.installedComponents[update.name] = {
          version: update.newVersion,
          installedAt: new Date().toISOString(),
        }
      }

      // Install any new dependencies
      if (allDependencies.size > 0) {
        const packageManager = await detectPackageManager(cwd)
        await installDependencies(cwd, packageManager, Array.from(allDependencies))
      }

      // Save tracking file
      await fs.writeJson(trackingFile, tracking, { spaces: 2 })

      spinner.succeed('Components updated successfully!')
      logger.break()
      logger.success('Update complete!')
    } catch (error) {
      spinner.fail('Failed to update components.')
      logger.error(error)
      process.exit(1)
    }
  })

function resolveComponentPath(componentAlias: string, componentName: string, filePath: string): string {
  const basePath = componentAlias.replace(/^@\//, 'src/')
  const fileName = path.basename(filePath)

  if (fileName.includes('.stories.') || fileName === 'index.ts') {
    return ''
  }

  return path.join(basePath, 'ui', `${componentName}.tsx`)
}

function resolveUtilPath(utilAlias: string, filePath: string): string {
  const basePath = utilAlias.replace(/^@\//, 'src/')
  const fileName = path.basename(filePath)

  if (fileName === 'cn.ts') {
    return `${basePath}.ts`
  }

  return path.join(path.dirname(basePath), fileName)
}

function transformImports(
  content: string,
  aliases: { components: string; utils: string }
): string {
  let transformed = content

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

