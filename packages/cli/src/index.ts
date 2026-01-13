import { Command } from 'commander'
import { initCommand } from './commands/init'
import { addCommand } from './commands/add'
import { updateCommand } from './commands/update'

const program = new Command()

program
  .name('xybot-ui')
  .description('CLI for adding xybot UI components to your project')
  .version('0.1.0')

program.addCommand(initCommand)
program.addCommand(addCommand)
program.addCommand(updateCommand)

program.parse()

