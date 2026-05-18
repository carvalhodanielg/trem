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
                message: 'Architecture ready. What would you like to do?',
                choices: [
                    { name: 'approve', message: 'Approve — accept this architecture' },
                    { name: 'edit', message: 'Edit — I want to revise it manually' },
                    { name: 'abort', message: 'Abort — discard and exit' },
                ],
            });
            return res.choice;
        },
    };
}
function showPreview(content) {
    const lines = content.split('\n').slice(0, 20);
    process.stdout.write('\n' + chalk.dim('--- arch preview ---') + '\n');
    process.stdout.write(lines.join('\n') + '\n');
    process.stdout.write(chalk.dim('---') + '\n\n');
}
function nextAdrNumber(decisionsDir) {
    if (!fs.existsSync(decisionsDir))
        return '001';
    const count = fs.readdirSync(decisionsDir).filter(f => /^ADR-\d+/.test(f)).length;
    return String(count + 1).padStart(3, '0');
}
export async function archCommand(opts, projectDir = process.cwd(), prompts) {
    const state = readState(projectDir);
    if (state.gates.spec !== 'approved') {
        process.stderr.write(chalk.red('No approved spec found. Run trem spec first.\n'));
        process.exit(1);
    }
    const specPath = opts.spec
        ? path.resolve(opts.spec)
        : state.path;
    if (!specPath || !fs.existsSync(specPath)) {
        process.stderr.write(chalk.red('Spec file not found. Run trem spec first.\n'));
        process.exit(1);
    }
    const specContent = fs.readFileSync(specPath, 'utf-8');
    const featureSlug = state.feature ?? 'feature';
    let skill;
    try {
        skill = loadSkill(projectDir, 'arch.md');
    }
    catch {
        process.stderr.write(chalk.red('arch.md skill not found. Run trem init first.\n'));
        process.exit(1);
    }
    const specsDir = path.join(projectDir, '.trem', 'specs');
    fs.mkdirSync(specsDir, { recursive: true });
    const archFilePath = path.join(specsDir, `${featureSlug}-arch.md`);
    const spinner = ora('Running architecture subagent…').start();
    let archOutput;
    try {
        archOutput = await runAgent({
            projectDir,
            skill,
            artifact: specContent,
            instruction: `Write the architecture document to: ${archFilePath}\n\nOutput a complete architecture document covering: component breakdown, data flow, key technical decisions, external dependencies, and implementation notes.`,
            outputFile: archFilePath,
        });
    }
    catch (err) {
        spinner.fail('Architecture generation failed');
        const message = err instanceof Error ? err.message : String(err);
        process.stderr.write(chalk.red(`Error: ${message}\n`));
        process.exit(1);
    }
    if (!fs.existsSync(archFilePath)) {
        fs.writeFileSync(archFilePath, archOutput, 'utf-8');
    }
    spinner.succeed(chalk.green(`Architecture written to ${archFilePath}`));
    const decisionsDir = path.join(projectDir, '.trem', 'decisions');
    fs.mkdirSync(decisionsDir, { recursive: true });
    const adrNumber = nextAdrNumber(decisionsDir);
    const adrFilePath = path.join(decisionsDir, `ADR-${adrNumber}-${featureSlug}.md`);
    const adrSpinner = ora('Running ADR extraction subagent…').start();
    const archContent = fs.readFileSync(archFilePath, 'utf-8');
    let adrOutput;
    try {
        adrOutput = await runAgent({
            projectDir,
            skill,
            artifact: archContent,
            instruction: `Extract 2-4 key architecture decisions from the architecture document above and write them as Architecture Decision Records (ADRs) to: ${adrFilePath}\n\nEach ADR must include: title, status (Accepted), context, decision, and consequences.`,
            outputFile: adrFilePath,
        });
    }
    catch (err) {
        adrSpinner.fail('ADR extraction failed');
        const message = err instanceof Error ? err.message : String(err);
        process.stderr.write(chalk.red(`Error: ${message}\n`));
        process.exit(1);
    }
    if (!fs.existsSync(adrFilePath)) {
        fs.writeFileSync(adrFilePath, adrOutput, 'utf-8');
    }
    adrSpinner.succeed(chalk.green(`ADRs written to ${adrFilePath}`));
    showPreview(archContent);
    const resolvedPrompts = prompts ?? await makeDefaultPrompts();
    const choice = await resolvedPrompts.gateChoice();
    if (choice === 'abort') {
        process.stdout.write(chalk.yellow('Aborted. Architecture file kept at ' + archFilePath + '\n'));
        return;
    }
    if (choice === 'edit') {
        process.stdout.write(`Edit the architecture at:\n  ${archFilePath}\n`);
        process.stdout.write('Run ' + chalk.bold('trem arch') + ' again when ready.\n');
        return;
    }
    writeState(projectDir, {
        ...state,
        phase: 'tasks',
        archFile: archFilePath,
        gates: {
            ...state.gates,
            arch: 'approved',
        },
    });
    process.stdout.write(chalk.green('✓ Architecture approved. Run ') + chalk.bold('trem tasks') + chalk.green(' to decompose into tasks.\n'));
}
//# sourceMappingURL=arch.js.map