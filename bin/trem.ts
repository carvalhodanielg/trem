#!/usr/bin/env node
import { Command } from 'commander'
import { initCommand } from '../src/commands/init.js'
import { specCommand } from '../src/commands/spec.js'
import { tddCommand } from '../src/commands/tdd.js'
import { archCommand } from '../src/commands/arch.js'
import { tasksCommand } from '../src/commands/tasks.js'
import { reviewCommand } from '../src/commands/review.js'
import { statusCommand } from '../src/commands/status.js'
import { nextCommand } from '../src/commands/next.js'

const program = new Command()

program
  .name('trem')
  .description('Spec-driven AI development CLI')
  .version('0.1.0')

program
  .command('init')
  .description('Initialize trem in the current project')
  .option('--type <key>', 'project type (frontend | backend | fullstack | lib | cli)')
  .option('--agents <list>', 'comma-separated agent list (codex,claude,cursor)')
  .option('--force', 'overwrite existing configuration')
  .action(async (opts: { type?: string; agents?: string; force?: boolean }) => {
    await initCommand(opts)
  })

program
  .command('spec [idea]')
  .description('Generate a spec from an idea')
  .option('--file <path>', 'load idea from a file')
  .action(async (idea: string | undefined, opts: { file?: string }) => {
    await specCommand(idea, opts)
  })

program
  .command('tdd')
  .description('Generate a Technical Design Document from an approved spec')
  .option('--mode <mode>', 'tdd mode (unified | tasks)')
  .action(async (opts: { mode?: string }) => {
    await tddCommand(opts)
  })

program
  .command('arch')
  .description('Generate an architecture document from an approved spec')
  .option('--spec <name>', 'spec file to use')
  .action(async (opts: { spec?: string }) => {
    await archCommand(opts)
  })

program
  .command('tasks')
  .description('Decompose an approved architecture into executable tasks')
  .action(async () => {
    await tasksCommand({})
  })

program
  .command('review')
  .description('Run quality and security review on changed files')
  .option('--only <agent>', 'run only one agent (quality | security)')
  .action(async (opts: { only?: string }) => {
    await reviewCommand(opts)
  })

program
  .command('status')
  .description('Show current workflow phase, gate states, and next command')
  .action(() => {
    statusCommand()
  })

program
  .command('next')
  .description('Run the next step in the workflow automatically')
  .action(async () => {
    await nextCommand()
  })

program.parse()
