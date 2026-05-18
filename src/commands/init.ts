import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import chalk from 'chalk'
import ora from 'ora'
import { readState, writeState, type AgentType, type ProjectType } from '../state.js'
import { getProjectType } from '../project-types.js'
import { writeContext } from '../agents/context-scanner.js'
import { loadEnquirerPrompt } from '../utils/prompt.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PKG_ROOT = path.resolve(__dirname, '../..')

export interface InitOptions {
  type?: string
  agents?: string
  force?: boolean
}

export interface InitPrompts {
  selectAgents(): Promise<AgentType[]>
  selectPrimary(agents: AgentType[]): Promise<AgentType>
  selectType(): Promise<ProjectType>
  confirm(message: string): Promise<boolean>
}

const AGENT_CHOICES = [
  { name: 'codex' as AgentType, message: 'Codex (OpenAI)' },
  { name: 'claude' as AgentType, message: 'Claude Code (Anthropic)' },
  { name: 'cursor' as AgentType, message: 'Cursor' },
]

const TYPE_CHOICES = [
  { name: 'frontend' as ProjectType, message: 'Frontend (React / Next.js / Vue)' },
  { name: 'backend' as ProjectType, message: 'Backend (API / services)' },
  { name: 'fullstack' as ProjectType, message: 'Fullstack (frontend + backend in one repo)' },
  { name: 'lib' as ProjectType, message: 'Library / SDK / package' },
  { name: 'cli' as ProjectType, message: 'CLI tool' },
]

async function makeDefaultPrompts(): Promise<InitPrompts> {
  const prompt = await loadEnquirerPrompt()
  return {
    async selectAgents(): Promise<AgentType[]> {
      const response = await prompt({
        type: 'multiselect',
        name: 'agents',
        message: 'Which AI agents does your team use? (space to select, enter to confirm)',
        choices: AGENT_CHOICES,
      }) as { agents: AgentType[] }
      return response.agents
    },

    async selectPrimary(agents: AgentType[]): Promise<AgentType> {
      const choices = AGENT_CHOICES.filter(c => agents.includes(c.name))
      const response = await prompt({
        type: 'select',
        name: 'primary',
        message: 'Which agent should trem use to run subagents?',
        choices,
      }) as { primary: AgentType }
      return response.primary
    },

    async selectType(): Promise<ProjectType> {
      const response = await prompt({
        type: 'select',
        name: 'type',
        message: 'Which project type are you setting up?',
        choices: TYPE_CHOICES,
      }) as { type: ProjectType }
      return response.type
    },

    async confirm(message: string): Promise<boolean> {
      const response = await prompt({
        type: 'confirm',
        name: 'answer',
        message,
      }) as { answer: boolean }
      return response.answer
    },
  }
}

function getSkillsDir(): string {
  return path.join(PKG_ROOT, 'src', 'skills')
}

function parseAgentList(raw: string): AgentType[] {
  const valid = new Set<AgentType>(['codex', 'claude', 'cursor'])
  const parsed = raw.split(',').map(a => a.trim().toLowerCase())
  for (const a of parsed) {
    if (!valid.has(a as AgentType)) {
      throw new Error(`Unknown agent: "${a}". Valid agents: codex, claude, cursor`)
    }
  }
  return parsed as AgentType[]
}

function parseProjectType(raw: string): ProjectType {
  const valid = new Set<ProjectType>(['frontend', 'backend', 'fullstack', 'lib', 'cli'])
  const parsed = raw.trim().toLowerCase()
  if (!valid.has(parsed as ProjectType)) {
    throw new Error(`Unknown project type: "${parsed}". Valid types: frontend, backend, fullstack, lib, cli`)
  }
  return parsed as ProjectType
}

function detectProjectName(projectDir: string): string {
  const pkgPath = path.join(projectDir, 'package.json')
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8')) as { name?: string }
      if (typeof pkg.name === 'string' && pkg.name.trim()) {
        return pkg.name.trim()
      }
    } catch {
      // fall through
    }
  }
  return path.basename(projectDir)
}

async function isOnPath(cmd: string): Promise<boolean> {
  const { execa } = await import('execa')
  try {
    await execa('which', [cmd])
    return true
  } catch {
    return false
  }
}

function createTremDirs(projectDir: string): void {
  for (const sub of ['skills', 'specs', 'tasks', 'decisions', 'docs']) {
    fs.mkdirSync(path.join(projectDir, '.trem', sub), { recursive: true })
  }
}

function copySkills(projectDir: string, type: ProjectType): void {
  const typeDef = getProjectType(type)
  const skillsDir = getSkillsDir()
  const destDir = path.join(projectDir, '.trem', 'skills')

  for (const skill of typeDef.skills) {
    const dest = path.join(destDir, skill.name)
    if (fs.existsSync(dest)) continue
    const src = path.join(skillsDir, skill.source)
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, dest)
    }
  }
}

function getTemplatesDir(): string {
  return path.join(PKG_ROOT, 'src', 'templates')
}

function loadTemplate(templateName: string): string {
  const templatePath = path.join(getTemplatesDir(), templateName)
  if (!fs.existsSync(templatePath)) {
    throw new Error(`Template not found: ${templateName}`)
  }
  return fs.readFileSync(templatePath, 'utf-8')
}

function writeInstructionFiles(
  projectDir: string,
  agents: AgentType[],
  type: ProjectType,
): void {
  const typeDef = getProjectType(type)

  if (agents.includes('codex') || agents.includes('claude')) {
    const agentContent = loadTemplate(typeDef.agentTemplate)
    if (agents.includes('codex')) {
      fs.writeFileSync(path.join(projectDir, 'AGENTS.md'), agentContent, 'utf-8')
    }
    if (agents.includes('claude')) {
      fs.writeFileSync(path.join(projectDir, 'CLAUDE.md'), agentContent, 'utf-8')
    }
  }

  if (agents.includes('cursor')) {
    const cursorContent = loadTemplate(typeDef.cursorTemplate)
    fs.writeFileSync(path.join(projectDir, '.cursorrules'), cursorContent, 'utf-8')
  }
}

function generateConfigYaml(opts: {
  name: string
  type: ProjectType
  agents: AgentType[]
  primary: AgentType
}): string {
  const agentsList = opts.agents.map(a => `    - ${a}`).join('\n')
  return `project:
  name: "${opts.name}"
  type: ${opts.type}

agent:
  agents:
${agentsList}
  primary: ${opts.primary}

workflow:
  gates:
    spec: true
    tdd: true
    arch: true
    tasks: true
    review: true
  security:
    required: true

integrations:
  mcp:
    provider: null
    projectId: null
`
}

function patchGitignore(projectDir: string): void {
  const gitignorePath = path.join(projectDir, '.gitignore')
  const lines = ['.trem/state.json', '.trem/context.md']
  const marker = '# trem'

  if (!fs.existsSync(gitignorePath)) return

  const current = fs.readFileSync(gitignorePath, 'utf-8')
  if (current.includes(marker)) return

  const addition = `\n${marker}\n${lines.join('\n')}\n`
  fs.appendFileSync(gitignorePath, addition, 'utf-8')
}

export async function initCommand(
  opts: InitOptions,
  projectDir = process.cwd(),
  prompts?: InitPrompts,
): Promise<void> {
  const resolvedPrompts = prompts ?? await makeDefaultPrompts()
  const configPath = path.join(projectDir, '.trem', 'config.yaml')
  const alreadyInitialized = fs.existsSync(configPath)

  if (alreadyInitialized && !opts.force) {
    const proceed = await resolvedPrompts.confirm(
      'trem is already initialized in this project. Reinitialize?',
    )
    if (!proceed) {
      process.stderr.write(chalk.yellow('Aborted.\n'))
      return
    }
  }

  // Agent selection
  let agents: AgentType[]
  if (opts.agents) {
    agents = parseAgentList(opts.agents)
  } else {
    agents = await resolvedPrompts.selectAgents()
  }

  if (agents.length === 0) {
    process.stderr.write(chalk.red('At least one agent must be selected.\n'))
    process.exit(1)
  }

  // Primary agent
  let primary: AgentType
  if (agents.length === 1) {
    primary = agents[0]
  } else if (opts.agents) {
    primary = agents[0]
  } else {
    primary = await resolvedPrompts.selectPrimary(agents)
  }

  // Cursor-as-primary warning
  if (primary === 'cursor') {
    process.stderr.write(
      chalk.yellow(
        '! Cursor does not support headless subagent calls.\n' +
        '  trem will generate prompt files you can paste into Cursor manually.\n' +
        '  Set agent.primary to codex or claude for automated subagent execution.\n',
      ),
    )
  }

  // PATH check for primary agent (skip cursor — no CLI)
  if (primary !== 'cursor') {
    const cliName = primary === 'claude' ? 'claude' : 'codex'
    const available = await isOnPath(cliName)
    if (!available) {
      const installUrl =
        primary === 'claude'
          ? 'https://github.com/anthropics/claude-code'
          : 'https://github.com/openai/codex'
      process.stderr.write(
        chalk.yellow(
          `! ${cliName} not found on PATH. Install it before running subagents.\n  ${installUrl}\n`,
        ),
      )
    }
  }

  // Project type
  let type: ProjectType
  if (opts.type) {
    type = parseProjectType(opts.type)
  } else {
    type = await resolvedPrompts.selectType()
  }

  const spinner = ora('Setting up trem…').start()

  try {
    createTremDirs(projectDir)

    spinner.text = 'Scanning project…'
    writeContext(projectDir)

    spinner.text = 'Installing skills…'
    copySkills(projectDir, type)

    spinner.text = 'Writing instruction files…'
    writeInstructionFiles(projectDir, agents, type)

    spinner.text = 'Writing config…'
    const name = detectProjectName(projectDir)
    const configContent = generateConfigYaml({ name, type, agents, primary })
    fs.writeFileSync(configPath, configContent, 'utf-8')

    spinner.text = 'Initializing state…'
    const state = readState(projectDir)
    writeState(projectDir, {
      ...state,
      phase: 'init',
      agents,
      primaryAgent: primary,
      projectType: type,
    })

    patchGitignore(projectDir)

    spinner.succeed(chalk.green(`trem initialized (${type} project, primary: ${primary})`))

    const typeDef = getProjectType(type)
    process.stdout.write(`\nInstalled skills: ${typeDef.skills.map(s => s.name).join(', ')}\n`)
    process.stdout.write(`Run ${chalk.bold('trem spec "<idea>"')} to start your first feature.\n`)
  } catch (err) {
    spinner.fail('Initialization failed')
    const message = err instanceof Error ? err.message : String(err)
    process.stderr.write(chalk.red(`Error: ${message}\n`))
    process.exit(1)
  }
}
