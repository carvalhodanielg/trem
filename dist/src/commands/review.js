import fs from 'node:fs';
import path from 'node:path';
import chalk from 'chalk';
import ora from 'ora';
import { execa } from 'execa';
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
                message: 'Review complete. What would you like to do?',
                choices: [
                    { name: 'approve', message: 'Approve — accept the review findings' },
                    { name: 'changes', message: 'Request changes — address findings before proceeding' },
                ],
            });
            return res.choice;
        },
    };
}
const SECURITY_PATTERNS = ['auth', 'api', 'route', 'db', 'data', 'model', 'service', 'middleware'];
function isSecurityRelevant(filePath) {
    const lower = filePath.toLowerCase();
    return SECURITY_PATTERNS.some(p => lower.includes(p));
}
async function getChangedFiles(projectDir) {
    try {
        const result = await execa('git', ['diff', '--name-only', 'HEAD'], { cwd: projectDir });
        const files = result.stdout.trim().split('\n').filter(Boolean);
        if (files.length > 0)
            return files;
    }
    catch {
        // not a git repo or HEAD doesn't exist — fall through
    }
    try {
        const result = await execa('git', ['diff', '--name-only'], { cwd: projectDir });
        return result.stdout.trim().split('\n').filter(Boolean);
    }
    catch {
        return [];
    }
}
function readChangedFileContents(files, projectDir) {
    const MAX_SIZE = 500 * 1024;
    const parts = [];
    for (const file of files) {
        const fullPath = path.resolve(projectDir, file);
        if (!fs.existsSync(fullPath))
            continue;
        const stat = fs.statSync(fullPath);
        if (stat.size > MAX_SIZE)
            continue;
        try {
            const content = fs.readFileSync(fullPath, 'utf-8');
            parts.push(`### ${file}\n\`\`\`\n${content}\n\`\`\``);
        }
        catch {
            // skip unreadable files
        }
    }
    return parts.join('\n\n');
}
function countSeverity(text, level) {
    const re = new RegExp(`\\b${level}\\b`, 'gi');
    return (text.match(re) ?? []).length;
}
export async function reviewCommand(opts, projectDir = process.cwd(), prompts) {
    const state = readState(projectDir);
    const runQuality = opts.only !== 'security';
    const runSecurity = opts.only !== 'quality';
    if (opts.only && opts.only !== 'quality' && opts.only !== 'security') {
        process.stderr.write(chalk.red(`Unknown --only value: ${opts.only}. Use "quality" or "security".\n`));
        process.exit(1);
    }
    const changedFiles = await getChangedFiles(projectDir);
    if (changedFiles.length === 0) {
        process.stdout.write(chalk.yellow('No changed files detected. Nothing to review.\n'));
        return;
    }
    const specContent = state.path && fs.existsSync(state.path)
        ? fs.readFileSync(state.path, 'utf-8')
        : '';
    const featureSlug = state.feature ?? 'feature';
    const specsDir = path.join(projectDir, '.trem', 'specs');
    fs.mkdirSync(specsDir, { recursive: true });
    const reviewFilePath = path.join(specsDir, `${featureSlug}-review.md`);
    const changedContents = readChangedFileContents(changedFiles, projectDir);
    const securityFiles = changedFiles.filter(isSecurityRelevant);
    const securityContents = securityFiles.length > 0
        ? readChangedFileContents(securityFiles, projectDir)
        : changedContents;
    let qualityOutput = '';
    let securityOutput = '';
    if (runQuality) {
        let reviewSkill;
        try {
            reviewSkill = loadSkill(projectDir, 'review.md');
        }
        catch {
            process.stderr.write(chalk.red('review.md skill not found. Run trem init first.\n'));
            process.exit(1);
        }
        const qualitySpinner = ora('Running quality review subagent…').start();
        try {
            qualityOutput = await runAgent({
                projectDir,
                skill: reviewSkill,
                artifact: changedContents + (specContent ? `\n\n### Spec\n${specContent}` : ''),
                instruction: 'Review the changed files for quality issues. For each finding output: severity (critical/major/minor), location (file:line if known), description, and suggestion.',
            });
        }
        catch (err) {
            qualitySpinner.fail('Quality review failed');
            const message = err instanceof Error ? err.message : String(err);
            process.stderr.write(chalk.red(`Error: ${message}\n`));
            process.exit(1);
        }
        qualitySpinner.succeed(chalk.green('Quality review complete'));
    }
    if (runSecurity) {
        let securitySkill;
        try {
            securitySkill = loadSkill(projectDir, 'security.md');
        }
        catch {
            process.stderr.write(chalk.red('security.md skill not found. Run trem init first.\n'));
            process.exit(1);
        }
        const securitySpinner = ora('Running security review subagent…').start();
        try {
            securityOutput = await runAgent({
                projectDir,
                skill: securitySkill,
                artifact: securityContents,
                instruction: 'Review the changed files for security vulnerabilities. For each finding output: severity (critical/major/minor), location (file:line if known), description, and suggestion.',
            });
        }
        catch (err) {
            securitySpinner.fail('Security review failed');
            const message = err instanceof Error ? err.message : String(err);
            process.stderr.write(chalk.red(`Error: ${message}\n`));
            process.exit(1);
        }
        securitySpinner.succeed(chalk.green('Security review complete'));
    }
    const sections = [`# Review: ${featureSlug}\n\n**Date**: ${new Date().toISOString().slice(0, 10)}\n`];
    if (qualityOutput)
        sections.push(`## Quality Findings\n\n${qualityOutput}`);
    if (securityOutput)
        sections.push(`## Security Findings\n\n${securityOutput}`);
    const reviewContent = sections.join('\n\n');
    fs.writeFileSync(reviewFilePath, reviewContent, 'utf-8');
    process.stdout.write(chalk.green(`Review written to ${reviewFilePath}\n\n`));
    const criticalCount = countSeverity(reviewContent, 'critical');
    const majorCount = countSeverity(reviewContent, 'major');
    const minorCount = countSeverity(reviewContent, 'minor');
    process.stdout.write('Summary:\n');
    if (criticalCount > 0)
        process.stdout.write(chalk.red(`  critical: ${criticalCount}\n`));
    if (majorCount > 0)
        process.stdout.write(chalk.yellow(`  major:    ${majorCount}\n`));
    if (minorCount > 0)
        process.stdout.write(`  minor:    ${minorCount}\n`);
    if (criticalCount === 0 && majorCount === 0 && minorCount === 0) {
        process.stdout.write(chalk.green('  No findings.\n'));
    }
    process.stdout.write('\n');
    const resolvedPrompts = prompts ?? await makeDefaultPrompts();
    const choice = await resolvedPrompts.gateChoice();
    if (choice === 'approve') {
        writeState(projectDir, {
            ...state,
            phase: 'done',
            gates: {
                ...state.gates,
                review: 'approved',
            },
        });
        process.stdout.write(chalk.green('✓ Review approved.\n'));
    }
    else {
        process.stdout.write(chalk.yellow('Address the findings and run ') + chalk.bold('trem review') + chalk.yellow(' again.\n'));
    }
    if (criticalCount > 0) {
        process.exitCode = 1;
    }
}
//# sourceMappingURL=review.js.map