import fs from 'node:fs';
import path from 'node:path';
import chalk from 'chalk';
import ora from 'ora';
import { readState, writeState } from '../state.js';
import { loadSkill, runAgent } from '../agents/runner.js';
async function makeDefaultPrompts() {
    const enquirer = (await import('enquirer')).default;
    const prompt = enquirer.prompt;
    return {
        async gateChoice() {
            const res = await prompt({
                type: 'select',
                name: 'choice',
                message: 'Tasks ready. What would you like to do?',
                choices: [
                    { name: 'approve', message: 'Approve — accept these tasks' },
                    { name: 'edit', message: 'Edit — I want to revise them manually' },
                    { name: 'abort', message: 'Abort — discard and exit' },
                ],
            });
            return res.choice;
        },
        async askMcpPush() {
            const res = await prompt({
                type: 'select',
                name: 'choice',
                message: 'Tasks generated. What next?',
                choices: [
                    { name: 'push', message: '[1] Push to project management tool (requires MCP integration)' },
                    { name: 'skip', message: '[2] Keep as local markdown files only' },
                ],
            });
            return res.choice;
        },
    };
}
function printMcpNotConfigured() {
    process.stdout.write(chalk.yellow('No MCP integration configured.\n'));
    process.stdout.write('To push tasks to ClickUp, Linear, or Jira, add to .trem/config.yaml:\n\n');
    process.stdout.write('  integrations:\n');
    process.stdout.write('    mcp:\n');
    process.stdout.write('      provider: clickup   # or: linear | jira\n');
    process.stdout.write('      projectId: "your-project-id"\n\n');
}
export async function tasksCommand(opts, projectDir = process.cwd(), prompts) {
    const state = readState(projectDir);
    if (state.gates.arch !== 'approved') {
        process.stderr.write(chalk.red('No approved architecture found. Run trem arch first.\n'));
        process.exit(1);
    }
    if (!state.archFile || !fs.existsSync(state.archFile)) {
        process.stderr.write(chalk.red('Architecture file not found. Run trem arch first.\n'));
        process.exit(1);
    }
    const archContent = fs.readFileSync(state.archFile, 'utf-8');
    const featureSlug = state.feature ?? 'feature';
    let skill;
    try {
        skill = loadSkill(projectDir, 'tasks.md');
    }
    catch {
        process.stderr.write(chalk.red('tasks.md skill not found. Run trem init first.\n'));
        process.exit(1);
    }
    const tasksDir = path.join(projectDir, '.trem', 'tasks', featureSlug);
    fs.mkdirSync(tasksDir, { recursive: true });
    const spinner = ora('Running task decomposer subagent…').start();
    let tasksOutput;
    try {
        tasksOutput = await runAgent({
            projectDir,
            skill,
            artifact: archContent,
            instruction: `Decompose the architecture into atomic, independently executable tasks.\n\nWrite one file per task to: ${tasksDir}/\nName files T-001.md, T-002.md, etc.\n\nEach file must include: title, description, files to create/modify, acceptance criteria (measurable), complexity (S/M/L), and dependencies on other tasks.`,
            outputFile: path.join(tasksDir, 'T-001.md'),
        });
    }
    catch (err) {
        spinner.fail('Task decomposition failed');
        const message = err instanceof Error ? err.message : String(err);
        process.stderr.write(chalk.red(`Error: ${message}\n`));
        process.exit(1);
    }
    if (!fs.existsSync(path.join(tasksDir, 'T-001.md'))) {
        fs.writeFileSync(path.join(tasksDir, 'T-001.md'), tasksOutput, 'utf-8');
    }
    spinner.succeed(chalk.green(`Tasks written to ${tasksDir}`));
    const taskFiles = fs.readdirSync(tasksDir).filter(f => /^T-\d+\.md$/.test(f)).sort();
    process.stdout.write('\nGenerated tasks:\n');
    for (const f of taskFiles) {
        process.stdout.write(`  ${f}\n`);
    }
    process.stdout.write('\n');
    const resolvedPrompts = prompts ?? await makeDefaultPrompts();
    const choice = await resolvedPrompts.gateChoice();
    if (choice === 'abort') {
        process.stdout.write(chalk.yellow('Aborted. Task files kept at ' + tasksDir + '\n'));
        return;
    }
    if (choice === 'edit') {
        process.stdout.write(`Edit tasks at:\n  ${tasksDir}/\n`);
        process.stdout.write('Run ' + chalk.bold('trem tasks') + ' again when ready.\n');
        return;
    }
    writeState(projectDir, {
        ...state,
        phase: 'execution',
        gates: {
            ...state.gates,
            tasks: 'approved',
        },
    });
    process.stdout.write(chalk.green('✓ Tasks approved.\n'));
    const mcpChoice = await resolvedPrompts.askMcpPush();
    if (mcpChoice === 'push') {
        printMcpNotConfigured();
    }
    else {
        process.stdout.write('Tasks saved as local markdown files in ' + tasksDir + '\n');
    }
}
//# sourceMappingURL=tasks.js.map