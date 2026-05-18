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
        async askIdea() {
            const res = await prompt({
                type: 'input',
                name: 'idea',
                message: 'Describe the feature or idea:',
            });
            return res.idea.trim();
        },
        async gateChoice() {
            const res = await prompt({
                type: 'select',
                name: 'choice',
                message: 'Spec approved. What would you like to do next?',
                choices: [
                    { name: 'tdd', message: '[1] Generate TDD — produce a technical design document for the team' },
                    { name: 'arch', message: '[2] Continue to architecture — start building with AI (trem arch)' },
                    { name: 'stop', message: '[3] Stop here — I\'ll decide later' },
                    { name: 'edit', message: 'Edit — I want to revise the spec manually' },
                    { name: 'abort', message: 'Abort — discard and exit' },
                ],
            });
            return res.choice;
        },
    };
}
function slugify(text) {
    return text
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-')
        .slice(0, 60);
}
function datePrefix() {
    return new Date().toISOString().slice(0, 10);
}
function showPreview(content) {
    const lines = content.split('\n').slice(0, 20);
    process.stdout.write('\n' + chalk.dim('--- spec preview ---') + '\n');
    process.stdout.write(lines.join('\n') + '\n');
    process.stdout.write(chalk.dim('---') + '\n\n');
}
export async function specCommand(idea, opts, projectDir = process.cwd(), prompts) {
    const state = readState(projectDir);
    const resolvedPrompts = prompts ?? await makeDefaultPrompts();
    // Resolve the idea text
    let ideaText;
    if (opts.file) {
        if (!fs.existsSync(opts.file)) {
            process.stderr.write(chalk.red(`File not found: ${opts.file}\n`));
            process.exit(1);
        }
        ideaText = fs.readFileSync(opts.file, 'utf-8').trim();
    }
    else if (idea && idea.trim()) {
        ideaText = idea.trim();
    }
    else {
        ideaText = await resolvedPrompts.askIdea();
    }
    if (!ideaText) {
        process.stderr.write(chalk.red('No idea provided.\n'));
        process.exit(1);
    }
    const slug = slugify(ideaText);
    const specFileName = `${datePrefix()}-${slug}.md`;
    const specsDir = path.join(projectDir, '.trem', 'specs');
    const specFilePath = path.join(specsDir, specFileName);
    fs.mkdirSync(specsDir, { recursive: true });
    let skill;
    try {
        skill = loadSkill(projectDir, 'spec.md');
    }
    catch {
        process.stderr.write(chalk.red('spec.md skill not found. Run trem init first.\n'));
        process.exit(1);
    }
    const spinner = ora('Running spec subagent…').start();
    let output;
    try {
        output = await runAgent({
            projectDir,
            skill,
            artifact: ideaText,
            instruction: `Write the spec to: ${specFilePath}\n\nOutput the complete spec document as markdown.`,
            outputFile: specFilePath,
        });
    }
    catch (err) {
        spinner.fail('Spec generation failed');
        const message = err instanceof Error ? err.message : String(err);
        process.stderr.write(chalk.red(`Error: ${message}\n`));
        process.exit(1);
    }
    // Write output to file if the adapter didn't already do it
    if (!fs.existsSync(specFilePath)) {
        fs.writeFileSync(specFilePath, output, 'utf-8');
    }
    spinner.succeed(chalk.green(`Spec written to ${specFilePath}`));
    const specContent = fs.readFileSync(specFilePath, 'utf-8');
    showPreview(specContent);
    const choice = await resolvedPrompts.gateChoice();
    if (choice === 'abort') {
        process.stdout.write(chalk.yellow('Aborted. Spec file kept at ' + specFilePath + '\n'));
        return;
    }
    if (choice === 'edit') {
        process.stdout.write(`Edit the spec at:\n  ${specFilePath}\n`);
        process.stdout.write('Run ' + chalk.bold('trem spec') + ' again to re-run the gate when ready.\n');
        return;
    }
    const featureSlug = slug;
    const updatedState = {
        ...state,
        phase: choice === 'stop' ? 'tdd_or_arch' : choice === 'tdd' ? 'tdd' : 'arch',
        feature: featureSlug,
        path: specFilePath,
        gates: {
            ...state.gates,
            spec: 'approved',
        },
    };
    writeState(projectDir, updatedState);
    if (choice === 'stop') {
        process.stdout.write(chalk.green('✓ Spec approved.\n'));
        process.stdout.write('Run ' + chalk.bold('trem tdd') + ' or ' + chalk.bold('trem arch') + ' when ready.\n');
    }
    else if (choice === 'tdd') {
        process.stdout.write(chalk.green('✓ Spec approved. Run ') + chalk.bold('trem tdd') + chalk.green(' to generate a TDD.\n'));
    }
    else {
        process.stdout.write(chalk.green('✓ Spec approved. Run ') + chalk.bold('trem arch') + chalk.green(' to generate an architecture document.\n'));
    }
}
//# sourceMappingURL=spec.js.map