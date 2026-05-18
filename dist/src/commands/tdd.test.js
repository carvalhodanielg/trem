import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { tddCommand } from './tdd.js';
import { writeState, readState } from '../state.js';
vi.mock('../agents/runner.js', () => ({
    loadSkill: vi.fn((projectDir, name) => `# ${name} skill`),
    runAgent: vi.fn(async (opts) => {
        const content = '# TDD\n\nThis is the generated TDD document.\n';
        if (opts.outputFile) {
            fs.mkdirSync(path.dirname(opts.outputFile), { recursive: true });
            fs.writeFileSync(opts.outputFile, content, 'utf-8');
        }
        return content;
    }),
}));
function makeTmpDir() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'trem-tdd-test-'));
}
function makeApprovedState(tmp, feature = 'add-auth') {
    const specsDir = path.join(tmp, '.trem', 'specs');
    fs.mkdirSync(specsDir, { recursive: true });
    const specFile = path.join(specsDir, `2026-05-17-${feature}.md`);
    fs.writeFileSync(specFile, '# Spec\n\nApproved spec content.\n', 'utf-8');
    writeState(tmp, {
        phase: 'tdd',
        feature,
        path: specFile,
        agents: ['codex'],
        primaryAgent: 'codex',
        projectType: 'backend',
        gates: { spec: 'approved', tdd: 'pending', arch: 'pending', tasks: 'pending', review: 'pending' },
    });
    return specFile;
}
function makePrompts(mode, gate, mcp = 'skip') {
    return {
        askMode: async () => mode,
        gateChoice: async () => gate,
        askMcpPush: async () => mcp,
    };
}
describe('tddCommand', () => {
    let tmp;
    beforeEach(() => {
        tmp = makeTmpDir();
        fs.mkdirSync(path.join(tmp, '.trem', 'skills'), { recursive: true });
    });
    afterEach(() => {
        fs.rmSync(tmp, { recursive: true, force: true });
    });
    describe('gate check', () => {
        it('exits with error when gates.spec is pending (no state file)', async () => {
            const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {
                throw new Error('process.exit');
            }));
            const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
            await expect(tddCommand({}, tmp, makePrompts('unified', 'approve'))).rejects.toThrow('process.exit');
            expect(stderrSpy).toHaveBeenCalledWith(expect.stringContaining('No approved spec found'));
            expect(exitSpy).toHaveBeenCalledWith(1);
            exitSpy.mockRestore();
            stderrSpy.mockRestore();
        });
        it('exits with error when gates.spec is not approved', async () => {
            writeState(tmp, {
                phase: 'init',
                agents: [],
                gates: { spec: 'pending', tdd: 'pending', arch: 'pending', tasks: 'pending', review: 'pending' },
            });
            const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {
                throw new Error('process.exit');
            }));
            const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
            await expect(tddCommand({}, tmp, makePrompts('unified', 'approve'))).rejects.toThrow('process.exit');
            expect(stderrSpy).toHaveBeenCalledWith(expect.stringContaining('No approved spec found'));
            exitSpy.mockRestore();
            stderrSpy.mockRestore();
        });
        it('proceeds when gates.spec is approved', async () => {
            makeApprovedState(tmp);
            await tddCommand({}, tmp, makePrompts('unified', 'approve'));
            const state = readState(tmp);
            expect(state.gates.tdd).toBe('approved');
        });
    });
    describe('mode 1 — unified', () => {
        it('writes TDD file to .trem/docs/', async () => {
            makeApprovedState(tmp);
            await tddCommand({}, tmp, makePrompts('unified', 'approve'));
            const docsDir = path.join(tmp, '.trem', 'docs');
            const files = fs.readdirSync(docsDir);
            expect(files).toContain('add-auth-tdd.md');
        });
        it('sets gates.tdd to approved in state', async () => {
            makeApprovedState(tmp);
            await tddCommand({}, tmp, makePrompts('unified', 'approve'));
            const state = readState(tmp);
            expect(state.gates.tdd).toBe('approved');
        });
        it('sets tddFile in state', async () => {
            makeApprovedState(tmp);
            await tddCommand({}, tmp, makePrompts('unified', 'approve'));
            const state = readState(tmp);
            expect(state.tddFile).toContain('add-auth-tdd.md');
        });
        it('sets phase to tdd', async () => {
            makeApprovedState(tmp);
            await tddCommand({}, tmp, makePrompts('unified', 'approve'));
            const state = readState(tmp);
            expect(state.phase).toBe('tdd');
        });
        it('skips mode prompt when --mode unified is passed', async () => {
            makeApprovedState(tmp);
            const prompts = {
                askMode: vi.fn(async () => 'unified'),
                gateChoice: async () => 'approve',
                askMcpPush: async () => 'skip',
            };
            await tddCommand({ mode: 'unified' }, tmp, prompts);
            expect(prompts.askMode).not.toHaveBeenCalled();
        });
        it('does not ask about MCP push in unified mode', async () => {
            makeApprovedState(tmp);
            const prompts = {
                askMode: async () => 'unified',
                gateChoice: async () => 'approve',
                askMcpPush: vi.fn(async () => 'skip'),
            };
            await tddCommand({}, tmp, prompts);
            expect(prompts.askMcpPush).not.toHaveBeenCalled();
        });
    });
    describe('mode 2 — tasks', () => {
        it('writes TDD file to .trem/docs/', async () => {
            makeApprovedState(tmp);
            await tddCommand({}, tmp, makePrompts('tasks', 'approve'));
            const files = fs.readdirSync(path.join(tmp, '.trem', 'docs'));
            expect(files).toContain('add-auth-tdd.md');
        });
        it('creates tasks directory', async () => {
            makeApprovedState(tmp);
            await tddCommand({}, tmp, makePrompts('tasks', 'approve'));
            const tasksDir = path.join(tmp, '.trem', 'tasks', 'add-auth');
            expect(fs.existsSync(tasksDir)).toBe(true);
        });
        it('writes at least one task file', async () => {
            makeApprovedState(tmp);
            await tddCommand({}, tmp, makePrompts('tasks', 'approve'));
            const tasksDir = path.join(tmp, '.trem', 'tasks', 'add-auth');
            const files = fs.readdirSync(tasksDir);
            expect(files.length).toBeGreaterThan(0);
        });
        it('sets gates.tdd to approved in state', async () => {
            makeApprovedState(tmp);
            await tddCommand({}, tmp, makePrompts('tasks', 'approve'));
            const state = readState(tmp);
            expect(state.gates.tdd).toBe('approved');
        });
        it('asks about MCP push after approval', async () => {
            makeApprovedState(tmp);
            const prompts = {
                askMode: async () => 'tasks',
                gateChoice: async () => 'approve',
                askMcpPush: vi.fn(async () => 'skip'),
            };
            await tddCommand({}, tmp, prompts);
            expect(prompts.askMcpPush).toHaveBeenCalled();
        });
        it('prints MCP not configured message when user picks push', async () => {
            makeApprovedState(tmp);
            const stdoutSpy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
            await tddCommand({}, tmp, makePrompts('tasks', 'approve', 'push'));
            expect(stdoutSpy).toHaveBeenCalledWith(expect.stringContaining('No MCP integration configured'));
            stdoutSpy.mockRestore();
        });
        it('skips mode prompt when --mode tasks is passed', async () => {
            makeApprovedState(tmp);
            const prompts = {
                askMode: vi.fn(async () => 'tasks'),
                gateChoice: async () => 'approve',
                askMcpPush: async () => 'skip',
            };
            await tddCommand({ mode: 'tasks' }, tmp, prompts);
            expect(prompts.askMode).not.toHaveBeenCalled();
        });
    });
    describe('gate choices', () => {
        it('does not update state when user aborts', async () => {
            makeApprovedState(tmp);
            await tddCommand({}, tmp, makePrompts('unified', 'abort'));
            const state = readState(tmp);
            expect(state.gates.tdd).toBe('pending');
        });
        it('does not update state when user picks edit', async () => {
            makeApprovedState(tmp);
            await tddCommand({}, tmp, makePrompts('unified', 'edit'));
            const state = readState(tmp);
            expect(state.gates.tdd).toBe('pending');
        });
        it('keeps TDD file when user aborts', async () => {
            makeApprovedState(tmp);
            await tddCommand({}, tmp, makePrompts('unified', 'abort'));
            const tddFile = path.join(tmp, '.trem', 'docs', 'add-auth-tdd.md');
            expect(fs.existsSync(tddFile)).toBe(true);
        });
    });
});
//# sourceMappingURL=tdd.test.js.map