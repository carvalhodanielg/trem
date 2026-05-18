import fs from 'node:fs';
import path from 'node:path';
import chalk from 'chalk';
import { readState } from '../state.js';
import { specCommand } from './spec.js';
import { tddCommand } from './tdd.js';
import { archCommand } from './arch.js';
import { tasksCommand } from './tasks.js';
import { reviewCommand } from './review.js';
async function makeDefaultPrompts() {
    const enquirer = (await import('enquirer')).default;
    const prompt = enquirer.prompt;
    return {
        async chooseBranch() {
            const res = await prompt({
                type: 'select',
                name: 'choice',
                message: 'What would you like to do next?',
                choices: [
                    { name: 'tdd', message: '[1] Generate TDD — produce a technical design document for the team' },
                    { name: 'arch', message: '[2] Continue to architecture — start building with AI (trem arch)' },
                ],
            });
            return res.choice;
        },
    };
}
export async function nextCommand(projectDir = process.cwd(), prompts) {
    if (!fs.existsSync(path.join(projectDir, '.trem', 'config.yaml'))) {
        process.stderr.write(chalk.red('trem is not initialized in this directory. Run trem init first.\n'));
        process.exit(1);
    }
    const state = readState(projectDir);
    const resolvedPrompts = prompts ?? await makeDefaultPrompts();
    switch (state.phase) {
        case 'init':
            process.stdout.write(chalk.dim('→ Running: trem spec\n\n'));
            await specCommand(undefined, {}, projectDir);
            break;
        case 'spec':
        case 'tdd_or_arch': {
            const branch = await resolvedPrompts.chooseBranch();
            if (branch === 'tdd') {
                process.stdout.write(chalk.dim('→ Running: trem tdd\n\n'));
                await tddCommand({}, projectDir);
            }
            else {
                process.stdout.write(chalk.dim('→ Running: trem arch\n\n'));
                await archCommand({}, projectDir);
            }
            break;
        }
        case 'arch':
            process.stdout.write(chalk.dim('→ Running: trem tasks\n\n'));
            await tasksCommand({}, projectDir);
            break;
        case 'tasks':
        case 'execution':
            process.stdout.write(chalk.dim('→ Running: trem review\n\n'));
            await reviewCommand({}, projectDir);
            break;
        case 'tdd':
        case 'review':
        case 'done':
            process.stdout.write(chalk.green('✓ Workflow complete for this feature.\n'));
            break;
    }
}
//# sourceMappingURL=next.js.map