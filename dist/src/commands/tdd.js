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
        async askMode() {
            const res = await prompt({
                type: 'select',
                name: 'mode',
                message: 'What kind of TDD would you like to generate?',
                choices: [
                    { name: 'unified', message: '[1] Unified document — single .md file covering design, decisions, and approach' },
                    { name: 'tasks', message: '[2] Document + tasks — unified doc AND a broken-down task list' },
                ],
            });
            return res.mode;
        },
        async gateChoice() {
            const res = await prompt({
                type: 'select',
                name: 'choice',
                message: 'TDD ready. What would you like to do?',
                choices: [
                    { name: 'approve', message: 'Approve — accept this TDD' },
                    { name: 'edit', message: 'Edit — I want to revise it manually' },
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
function showPreview(content) {
    const lines = content.split('\n').slice(0, 20);
    process.stdout.write('\n' + chalk.dim('--- tdd preview ---') + '\n');
    process.stdout.write(lines.join('\n') + '\n');
    process.stdout.write(chalk.dim('---') + '\n\n');
}
function printMcpNotConfigured() {
    process.stdout.write(chalk.yellow('No MCP integration configured.\n'));
    process.stdout.write('To push tasks to ClickUp, Linear, or Jira, add to .trem/config.yaml:\n\n');
    process.stdout.write('  integrations:\n');
    process.stdout.write('    mcp:\n');
    process.stdout.write('      provider: clickup   # or: linear | jira\n');
    process.stdout.write('      projectId: "your-project-id"\n\n');
}
export async function tddCommand(opts, projectDir = process.cwd(), prompts) {
    const state = readState(projectDir);
    if (state.gates.spec !== 'approved') {
        process.stderr.write(chalk.red('No approved spec found. Run trem spec first.\n'));
        process.exit(1);
    }
    if (!state.path || !fs.existsSync(state.path)) {
        process.stderr.write(chalk.red('Spec file not found. Run trem spec first.\n'));
        process.exit(1);
    }
    const specContent = fs.readFileSync(state.path, 'utf-8');
    const featureSlug = state.feature ?? 'feature';
    let skill;
    try {
        skill = loadSkill(projectDir, 'tdd.md');
    }
    catch {
        process.stderr.write(chalk.red('tdd.md skill not found. Run trem init first.\n'));
        process.exit(1);
    }
    const resolvedPrompts = prompts ?? await makeDefaultPrompts();
    let mode;
    if (opts.mode === 'unified' || opts.mode === 'tasks') {
        mode = opts.mode;
    }
    else if (opts.mode) {
        process.stderr.write(chalk.red(`Unknown mode: ${opts.mode}. Use "unified" or "tasks".\n`));
        process.exit(1);
    }
    else {
        mode = await resolvedPrompts.askMode();
    }
    const docsDir = path.join(projectDir, '.trem', 'docs');
    fs.mkdirSync(docsDir, { recursive: true });
    const tddFilePath = path.join(docsDir, `${featureSlug}-tdd.md`);
    const spinner = ora('Running TDD subagent…').start();
    let tddOutput;
    try {
        tddOutput = await runAgent({
            projectDir,
            skill,
            artifact: specContent,
            instruction: `Write the technical design document to: ${tddFilePath}\n\nOutput a complete TDD covering: summary, problem being solved, technical approach, component breakdown, data model changes, API changes, dependencies, risks, and definition of done.`,
            outputFile: tddFilePath,
        });
    }
    catch (err) {
        spinner.fail('TDD generation failed');
        const message = err instanceof Error ? err.message : String(err);
        process.stderr.write(chalk.red(`Error: ${message}\n`));
        process.exit(1);
    }
    if (!fs.existsSync(tddFilePath)) {
        fs.writeFileSync(tddFilePath, tddOutput, 'utf-8');
    }
    spinner.succeed(chalk.green(`TDD written to ${tddFilePath}`));
    if (mode === 'tasks') {
        const tasksDir = path.join(projectDir, '.trem', 'tasks', featureSlug);
        fs.mkdirSync(tasksDir, { recursive: true });
        let tasksSkill;
        try {
            tasksSkill = loadSkill(projectDir, 'tasks.md');
        }
        catch {
            process.stderr.write(chalk.red('tasks.md skill not found. Run trem init first.\n'));
            process.exit(1);
        }
        const tddContent = fs.readFileSync(tddFilePath, 'utf-8');
        const tasksSpinner = ora('Running task decomposer subagent…').start();
        let tasksOutput;
        try {
            tasksOutput = await runAgent({
                projectDir,
                skill: tasksSkill,
                artifact: tddContent,
                instruction: `Decompose the TDD into atomic, independently executable tasks.\n\nWrite one file per task to: ${tasksDir}/\nName files T-001.md, T-002.md, etc.\n\nEach file must include: title, description, files to create/modify, acceptance criteria (measurable), complexity (S/M/L), and dependencies on other tasks.`,
                outputFile: path.join(tasksDir, 'T-001.md'),
            });
        }
        catch (err) {
            tasksSpinner.fail('Task decomposition failed');
            const message = err instanceof Error ? err.message : String(err);
            process.stderr.write(chalk.red(`Error: ${message}\n`));
            process.exit(1);
        }
        if (!fs.existsSync(path.join(tasksDir, 'T-001.md'))) {
            fs.writeFileSync(path.join(tasksDir, 'T-001.md'), tasksOutput, 'utf-8');
        }
        tasksSpinner.succeed(chalk.green(`Tasks written to ${tasksDir}`));
    }
    const tddContent = fs.readFileSync(tddFilePath, 'utf-8');
    showPreview(tddContent);
    const choice = await resolvedPrompts.gateChoice();
    if (choice === 'abort') {
        process.stdout.write(chalk.yellow('Aborted. TDD file kept at ' + tddFilePath + '\n'));
        return;
    }
    if (choice === 'edit') {
        process.stdout.write(`Edit the TDD at:\n  ${tddFilePath}\n`);
        process.stdout.write('Run ' + chalk.bold('trem tdd') + ' again when ready.\n');
        return;
    }
    writeState(projectDir, {
        ...state,
        phase: 'tdd',
        gates: {
            ...state.gates,
            tdd: 'approved',
        },
        tddFile: tddFilePath,
    });
    process.stdout.write(chalk.green('✓ TDD approved.\n'));
    if (mode === 'tasks') {
        const mcpChoice = await resolvedPrompts.askMcpPush();
        if (mcpChoice === 'push') {
            printMcpNotConfigured();
        }
    }
    if (mode === 'unified') {
        process.stdout.write('TDD is ready for the team. Committed to .trem/docs/\n');
    }
}
//# sourceMappingURL=tdd.js.map