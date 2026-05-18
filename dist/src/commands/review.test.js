import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { reviewCommand } from './review.js';
import { writeState, readState } from '../state.js';
vi.mock('execa', () => ({
    execa: vi.fn(),
}));
vi.mock('../agents/runner.js', () => ({
    loadSkill: vi.fn((_projectDir, name) => `# ${name} skill`),
    runAgent: vi.fn(async () => {
        return '## Findings\n\n- severity: minor, location: src/auth.ts:10, description: unused variable\n';
    }),
}));
function makeTmpDir() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'trem-review-test-'));
}
function makeState(tmp, feature = 'add-auth') {
    const specsDir = path.join(tmp, '.trem', 'specs');
    fs.mkdirSync(specsDir, { recursive: true });
    const specFile = path.join(specsDir, `2026-05-17-${feature}.md`);
    fs.writeFileSync(specFile, '# Spec\n\nApproved spec content.\n', 'utf-8');
    fs.mkdirSync(path.join(tmp, 'src', 'api'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'src', 'auth.ts'), 'export function auth() {}', 'utf-8');
    fs.writeFileSync(path.join(tmp, 'src', 'api', 'routes.ts'), 'export function routes() {}', 'utf-8');
    writeState(tmp, {
        phase: 'execution',
        feature,
        path: specFile,
        agents: ['codex'],
        primaryAgent: 'codex',
        projectType: 'backend',
        gates: { spec: 'approved', tdd: 'pending', arch: 'approved', tasks: 'approved', review: 'pending' },
    });
    return specFile;
}
function makePrompts(gate = 'approve') {
    return {
        gateChoice: async () => gate,
    };
}
async function setExecaReturnFiles() {
    const { execa } = await import('execa');
    // execa has overloaded signatures; cast required for test mock implementations
    vi.mocked(execa).mockImplementation((async (_cmd, args) => {
        if (Array.isArray(args) && args.includes('--name-only')) {
            return { stdout: 'src/auth.ts\nsrc/api/routes.ts' };
        }
        return { stdout: '' };
    }));
}
async function setExecaReturnEmpty() {
    const { execa } = await import('execa');
    vi.mocked(execa).mockResolvedValue({ stdout: '' });
}
describe('reviewCommand', () => {
    let tmp;
    beforeEach(async () => {
        tmp = makeTmpDir();
        fs.mkdirSync(path.join(tmp, '.trem', 'skills'), { recursive: true });
        await setExecaReturnFiles();
    });
    afterEach(() => {
        fs.rmSync(tmp, { recursive: true, force: true });
        process.exitCode = 0;
    });
    describe('agent selection', () => {
        it('runs both agents by default', async () => {
            const { runAgent } = await import('../agents/runner.js');
            vi.mocked(runAgent).mockClear();
            makeState(tmp);
            await reviewCommand({}, tmp, makePrompts());
            expect(vi.mocked(runAgent)).toHaveBeenCalledTimes(2);
        });
        it('runs only quality agent with --only quality', async () => {
            const { runAgent } = await import('../agents/runner.js');
            vi.mocked(runAgent).mockClear();
            makeState(tmp);
            await reviewCommand({ only: 'quality' }, tmp, makePrompts());
            expect(vi.mocked(runAgent)).toHaveBeenCalledTimes(1);
        });
        it('runs only security agent with --only security', async () => {
            const { runAgent } = await import('../agents/runner.js');
            vi.mocked(runAgent).mockClear();
            makeState(tmp);
            await reviewCommand({ only: 'security' }, tmp, makePrompts());
            expect(vi.mocked(runAgent)).toHaveBeenCalledTimes(1);
        });
        it('exits with error for unknown --only value', async () => {
            makeState(tmp);
            const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {
                throw new Error('process.exit');
            }));
            const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
            await expect(reviewCommand({ only: 'invalid' }, tmp, makePrompts())).rejects.toThrow('process.exit');
            expect(stderrSpy).toHaveBeenCalledWith(expect.stringContaining('Unknown --only value'));
            exitSpy.mockRestore();
            stderrSpy.mockRestore();
        });
    });
    describe('no changed files', () => {
        it('exits cleanly with warning when no files changed', async () => {
            await setExecaReturnEmpty();
            makeState(tmp);
            const stdoutSpy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
            await reviewCommand({}, tmp, makePrompts());
            expect(stdoutSpy).toHaveBeenCalledWith(expect.stringContaining('No changed files detected'));
            stdoutSpy.mockRestore();
        });
    });
    describe('review output', () => {
        it('writes review file to .trem/specs/', async () => {
            makeState(tmp);
            await reviewCommand({}, tmp, makePrompts());
            const reviewFile = path.join(tmp, '.trem', 'specs', 'add-auth-review.md');
            expect(fs.existsSync(reviewFile)).toBe(true);
        });
        it('sets gates.review to approved when user approves', async () => {
            makeState(tmp);
            await reviewCommand({}, tmp, makePrompts('approve'));
            const state = readState(tmp);
            expect(state.gates.review).toBe('approved');
        });
        it('sets phase to done on approve', async () => {
            makeState(tmp);
            await reviewCommand({}, tmp, makePrompts('approve'));
            const state = readState(tmp);
            expect(state.phase).toBe('done');
        });
        it('does not update state when user requests changes', async () => {
            makeState(tmp);
            await reviewCommand({}, tmp, makePrompts('changes'));
            const state = readState(tmp);
            expect(state.gates.review).toBe('pending');
        });
    });
    describe('critical findings', () => {
        it('sets process.exitCode to 1 when critical findings present', async () => {
            const { runAgent } = await import('../agents/runner.js');
            vi.mocked(runAgent).mockResolvedValue('## Findings\n\n- severity: critical, SQL injection vulnerability\n');
            makeState(tmp);
            await reviewCommand({ only: 'quality' }, tmp, makePrompts());
            expect(process.exitCode).toBe(1);
        });
        it('does not set process.exitCode to 1 when no critical findings', async () => {
            const { runAgent } = await import('../agents/runner.js');
            vi.mocked(runAgent).mockResolvedValue('## Findings\n\n- severity: minor, unused variable\n');
            makeState(tmp);
            await reviewCommand({ only: 'quality' }, tmp, makePrompts());
            expect(process.exitCode).not.toBe(1);
        });
    });
});
//# sourceMappingURL=review.test.js.map