import fs from 'node:fs'
import path from 'node:path'
import chalk from 'chalk'
import { readState, type Phase, type TremState } from '../state.js'

function nextCommand(phase: Phase): string {
  switch (phase) {
    case 'init': return 'trem spec'
    case 'spec':
    case 'tdd_or_arch': return 'trem tdd  or  trem arch'
    case 'tdd': return 'done (TDD path complete)'
    case 'arch': return 'trem tasks'
    case 'tasks':
    case 'execution': return 'trem review'
    case 'review':
    case 'done': return 'done'
  }
}

function derivePath(state: TremState): string | null {
  const { phase, gates } = state

  if (gates.tdd === 'approved' || phase === 'tdd') return 'TDD'

  if (
    gates.arch === 'approved' ||
    phase === 'arch' || phase === 'tasks' || phase === 'execution' || phase === 'review'
  ) return 'Architecture'

  if (phase === 'done') {
    return gates.review === 'approved' ? 'Architecture' : 'TDD'
  }

  if (phase === 'tdd_or_arch') return 'undecided'

  return null
}

function gateColor(status: string): string {
  if (status === 'approved') return chalk.green(status)
  if (status === 'skipped') return chalk.dim(status)
  return chalk.yellow(status)
}

function listFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir).filter(f => f.endsWith('.md')).sort()
}

export function statusCommand(projectDir = process.cwd()): void {
  let state
  try {
    state = readState(projectDir)
  } catch {
    process.stdout.write(chalk.yellow('trem is not initialized in this directory. Run trem init first.\n'))
    return
  }

  const configPath = path.join(projectDir, '.trem', 'config.yaml')
  if (!fs.existsSync(configPath)) {
    process.stdout.write(chalk.yellow('trem is not initialized in this directory. Run trem init first.\n'))
    return
  }

  const agentList = state.agents.length > 0 ? state.agents.join(', ') : '(none)'
  const primaryLabel = state.primaryAgent ? `  (primary: ${state.primaryAgent})` : ''
  const typeLabel = state.projectType ?? '(unknown)'
  const featureLabel = state.feature ?? '(none)'
  const currentPath = derivePath(state)

  process.stdout.write(chalk.bold('trem status\n\n'))
  process.stdout.write(`Project type: ${typeLabel}\n`)
  process.stdout.write(`Feature:      ${featureLabel}\n`)
  process.stdout.write(`Phase:        ${state.phase}\n`)
  if (currentPath !== null) {
    process.stdout.write(`Path:         ${currentPath}\n`)
  }
  process.stdout.write(`Agents:       ${agentList}${primaryLabel}\n`)
  process.stdout.write('\n')

  process.stdout.write('Gates:\n')
  const gates = state.gates
  process.stdout.write(`  spec    ${gateColor(gates.spec)}\n`)
  process.stdout.write(`  tdd     ${gateColor(gates.tdd)}\n`)
  process.stdout.write(`  arch    ${gateColor(gates.arch)}\n`)
  process.stdout.write(`  tasks   ${gateColor(gates.tasks)}\n`)
  process.stdout.write(`  review  ${gateColor(gates.review)}\n`)
  process.stdout.write('\n')

  process.stdout.write(`Next: ${chalk.bold(nextCommand(state.phase))}\n`)
  process.stdout.write('\n')

  const specsDir = path.join(projectDir, '.trem', 'specs')
  const specFiles = listFiles(specsDir)
  if (specFiles.length > 0) {
    process.stdout.write('Specs (.trem/specs/):\n')
    for (const f of specFiles) process.stdout.write(`  ${f}\n`)
    process.stdout.write('\n')
  }

  const docsDir = path.join(projectDir, '.trem', 'docs')
  const docFiles = listFiles(docsDir)
  if (docFiles.length > 0) {
    process.stdout.write('TDDs (.trem/docs/):\n')
    for (const f of docFiles) process.stdout.write(`  ${f}\n`)
    process.stdout.write('\n')
  }
}
