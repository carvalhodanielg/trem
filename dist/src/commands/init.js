import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import chalk from 'chalk';
import ora from 'ora';
import { readState, writeState } from '../state.js';
import { getProjectType } from '../project-types.js';
import { writeContext } from '../agents/context-scanner.js';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, '../..');
const AGENT_CHOICES = [
    { name: 'codex', message: 'Codex (OpenAI)' },
    { name: 'claude', message: 'Claude Code (Anthropic)' },
    { name: 'cursor', message: 'Cursor' },
];
const TYPE_CHOICES = [
    { name: 'frontend', message: 'Frontend (React / Next.js / Vue)' },
    { name: 'backend', message: 'Backend (API / services)' },
    { name: 'fullstack', message: 'Fullstack (frontend + backend in one repo)' },
    { name: 'lib', message: 'Library / SDK / package' },
    { name: 'cli', message: 'CLI tool' },
];
async function makeDefaultPrompts() {
    // Dynamic import to avoid side-effects in tests
    const enquirer = (await import('enquirer')).default;
    return {
        async selectAgents() {
            const response = await enquirer.prompt({
                type: 'multiselect',
                name: 'agents',
                message: 'Which AI agents does your team use? (space to select, enter to confirm)',
                choices: AGENT_CHOICES,
            });
            return response.agents;
        },
        async selectPrimary(agents) {
            const choices = AGENT_CHOICES.filter(c => agents.includes(c.name));
            const response = await enquirer.prompt({
                type: 'select',
                name: 'primary',
                message: 'Which agent should trem use to run subagents?',
                choices,
            });
            return response.primary;
        },
        async selectType() {
            const response = await enquirer.prompt({
                type: 'select',
                name: 'type',
                message: 'Which project type are you setting up?',
                choices: TYPE_CHOICES,
            });
            return response.type;
        },
        async confirm(message) {
            const response = await enquirer.prompt({
                type: 'confirm',
                name: 'answer',
                message,
            });
            return response.answer;
        },
    };
}
function getSkillsDir() {
    return path.join(PKG_ROOT, 'src', 'skills');
}
function parseAgentList(raw) {
    const valid = new Set(['codex', 'claude', 'cursor']);
    const parsed = raw.split(',').map(a => a.trim().toLowerCase());
    for (const a of parsed) {
        if (!valid.has(a)) {
            throw new Error(`Unknown agent: "${a}". Valid agents: codex, claude, cursor`);
        }
    }
    return parsed;
}
function parseProjectType(raw) {
    const valid = new Set(['frontend', 'backend', 'fullstack', 'lib', 'cli']);
    const parsed = raw.trim().toLowerCase();
    if (!valid.has(parsed)) {
        throw new Error(`Unknown project type: "${parsed}". Valid types: frontend, backend, fullstack, lib, cli`);
    }
    return parsed;
}
function detectProjectName(projectDir) {
    const pkgPath = path.join(projectDir, 'package.json');
    if (fs.existsSync(pkgPath)) {
        try {
            const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
            if (typeof pkg.name === 'string' && pkg.name.trim()) {
                return pkg.name.trim();
            }
        }
        catch {
            // fall through
        }
    }
    return path.basename(projectDir);
}
async function isOnPath(cmd) {
    const { execa } = await import('execa');
    try {
        await execa('which', [cmd]);
        return true;
    }
    catch {
        return false;
    }
}
function createTremDirs(projectDir) {
    for (const sub of ['skills', 'specs', 'tasks', 'decisions', 'docs']) {
        fs.mkdirSync(path.join(projectDir, '.trem', sub), { recursive: true });
    }
}
function copySkills(projectDir, type) {
    const typeDef = getProjectType(type);
    const skillsDir = getSkillsDir();
    const destDir = path.join(projectDir, '.trem', 'skills');
    for (const skill of typeDef.skills) {
        const dest = path.join(destDir, skill.name);
        if (fs.existsSync(dest))
            continue;
        const src = path.join(skillsDir, skill.source);
        if (fs.existsSync(src)) {
            fs.copyFileSync(src, dest);
        }
    }
}
function generateAgentFileContent(type) {
    const typeDef = getProjectType(type);
    const skillLines = typeDef.skills
        .map(s => `- \`.trem/skills/${s.name}\` — ${skillDescription(s.name)}`)
        .join('\n');
    return `# trem workflow — ${typeDef.displayName}

This project uses **trem** for spec-driven AI development.

## Core rule
Never write code without an approved spec in \`.trem/specs/\`.
Check \`trem status\` before starting any feature.

## Workflow
\`\`\`
trem spec "<idea>"  →  approve  →  trem tdd   (produce a design doc)
                                →  trem arch  →  trem tasks  →  implement  →  trem review
\`\`\`

## Skills installed
${skillLines}

Use the relevant skill file as a reference when working on that phase.

## Gate rules
- \`trem arch\` is blocked until the spec is approved
- \`trem tasks\` is blocked until the architecture is approved
- \`trem review\` should run before any PR is merged

## Security checklist (run before marking any task done)
- [ ] All user input is validated before use
- [ ] No secrets are hardcoded or logged
- [ ] Auth is checked on every protected operation
- [ ] Dependencies introduced have no known CVEs

## Project context
Read \`.trem/context.md\` for the project's stack, conventions, and directory structure.
This file is regenerated by \`trem init\` — do not edit it manually.
`;
}
function generateCursorRulesContent(type) {
    const typeDef = getProjectType(type);
    const skillLines = typeDef.skills
        .map(s => `Read .trem/skills/${s.name} when working on ${skillPhase(s.name)}.`)
        .join('\n');
    return `Always read .trem/context.md before starting any work.
Never write code without an approved spec in .trem/specs/.
Run trem spec before starting any feature.
Run trem status to see the current workflow phase.

${skillLines}

Run trem review before submitting any pull request.
Validate all user input. Never hardcode secrets. Check auth on every protected operation.
`;
}
function skillDescription(name) {
    const map = {
        'spec.md': 'system prompt for spec generation subagent',
        'arch.md': 'system prompt for architecture design subagent',
        'tdd.md': 'system prompt for TDD generation subagent',
        'review.md': 'system prompt for quality review subagent',
        'security.md': 'system prompt for security review subagent',
        'tasks.md': 'system prompt for task decomposition subagent',
        'ui-patterns.md': 'system prompt for UI patterns review subagent',
        'accessibility.md': 'system prompt for accessibility review subagent',
        'api-design.md': 'system prompt for API design review subagent',
        'data-modeling.md': 'system prompt for data modeling review subagent',
        'public-api.md': 'system prompt for public API design review subagent',
        'versioning.md': 'system prompt for versioning review subagent',
        'cli-ux.md': 'system prompt for CLI UX review subagent',
    };
    return map[name] ?? 'skill file';
}
function skillPhase(name) {
    const map = {
        'spec.md': 'spec generation',
        'arch.md': 'architecture design',
        'tdd.md': 'TDD generation',
        'review.md': 'code review',
        'security.md': 'security review',
        'tasks.md': 'task decomposition',
        'ui-patterns.md': 'UI pattern review',
        'accessibility.md': 'accessibility review',
        'api-design.md': 'API design review',
        'data-modeling.md': 'data modeling review',
        'public-api.md': 'public API review',
        'versioning.md': 'versioning review',
        'cli-ux.md': 'CLI UX review',
    };
    return map[name] ?? 'this phase';
}
function writeInstructionFiles(projectDir, agents, type) {
    const agentContent = generateAgentFileContent(type);
    const cursorContent = generateCursorRulesContent(type);
    if (agents.includes('codex')) {
        fs.writeFileSync(path.join(projectDir, 'AGENTS.md'), agentContent, 'utf-8');
    }
    if (agents.includes('claude')) {
        fs.writeFileSync(path.join(projectDir, 'CLAUDE.md'), agentContent, 'utf-8');
    }
    if (agents.includes('cursor')) {
        fs.writeFileSync(path.join(projectDir, '.cursorrules'), cursorContent, 'utf-8');
    }
}
function generateConfigYaml(opts) {
    const agentsList = opts.agents.map(a => `    - ${a}`).join('\n');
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
`;
}
function patchGitignore(projectDir) {
    const gitignorePath = path.join(projectDir, '.gitignore');
    const lines = ['.trem/state.json', '.trem/context.md'];
    const marker = '# trem';
    if (!fs.existsSync(gitignorePath))
        return;
    const current = fs.readFileSync(gitignorePath, 'utf-8');
    if (current.includes(marker))
        return;
    const addition = `\n${marker}\n${lines.join('\n')}\n`;
    fs.appendFileSync(gitignorePath, addition, 'utf-8');
}
export async function initCommand(opts, projectDir = process.cwd(), prompts) {
    const resolvedPrompts = prompts ?? await makeDefaultPrompts();
    const configPath = path.join(projectDir, '.trem', 'config.yaml');
    const alreadyInitialized = fs.existsSync(configPath);
    if (alreadyInitialized && !opts.force) {
        const proceed = await resolvedPrompts.confirm('trem is already initialized in this project. Reinitialize?');
        if (!proceed) {
            process.stderr.write(chalk.yellow('Aborted.\n'));
            return;
        }
    }
    // Agent selection
    let agents;
    if (opts.agents) {
        agents = parseAgentList(opts.agents);
    }
    else {
        agents = await resolvedPrompts.selectAgents();
    }
    if (agents.length === 0) {
        process.stderr.write(chalk.red('At least one agent must be selected.\n'));
        process.exit(1);
    }
    // Primary agent
    let primary;
    if (agents.length === 1) {
        primary = agents[0];
    }
    else if (opts.agents) {
        primary = agents[0];
    }
    else {
        primary = await resolvedPrompts.selectPrimary(agents);
    }
    // Cursor-as-primary warning
    if (primary === 'cursor') {
        process.stderr.write(chalk.yellow('! Cursor does not support headless subagent calls.\n' +
            '  trem will generate prompt files you can paste into Cursor manually.\n' +
            '  Set agent.primary to codex or claude for automated subagent execution.\n'));
    }
    // PATH check for primary agent (skip cursor — no CLI)
    if (primary !== 'cursor') {
        const cliName = primary === 'claude' ? 'claude' : 'codex';
        const available = await isOnPath(cliName);
        if (!available) {
            const installUrl = primary === 'claude'
                ? 'https://github.com/anthropics/claude-code'
                : 'https://github.com/openai/codex';
            process.stderr.write(chalk.yellow(`! ${cliName} not found on PATH. Install it before running subagents.\n  ${installUrl}\n`));
        }
    }
    // Project type
    let type;
    if (opts.type) {
        type = parseProjectType(opts.type);
    }
    else {
        type = await resolvedPrompts.selectType();
    }
    const spinner = ora('Setting up trem…').start();
    try {
        createTremDirs(projectDir);
        spinner.text = 'Scanning project…';
        writeContext(projectDir);
        spinner.text = 'Installing skills…';
        copySkills(projectDir, type);
        spinner.text = 'Writing instruction files…';
        writeInstructionFiles(projectDir, agents, type);
        spinner.text = 'Writing config…';
        const name = detectProjectName(projectDir);
        const configContent = generateConfigYaml({ name, type, agents, primary });
        fs.writeFileSync(configPath, configContent, 'utf-8');
        spinner.text = 'Initializing state…';
        const state = readState(projectDir);
        writeState(projectDir, {
            ...state,
            phase: 'init',
            agents,
            primaryAgent: primary,
            projectType: type,
        });
        patchGitignore(projectDir);
        spinner.succeed(chalk.green(`trem initialized (${type} project, primary: ${primary})`));
        const typeDef = getProjectType(type);
        process.stdout.write(`\nInstalled skills: ${typeDef.skills.map(s => s.name).join(', ')}\n`);
        process.stdout.write(`Run ${chalk.bold('trem spec "<idea>"')} to start your first feature.\n`);
    }
    catch (err) {
        spinner.fail('Initialization failed');
        const message = err instanceof Error ? err.message : String(err);
        process.stderr.write(chalk.red(`Error: ${message}\n`));
        process.exit(1);
    }
}
//# sourceMappingURL=init.js.map