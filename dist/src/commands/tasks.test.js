import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { tasksCommand } from './tasks.js';
import { writeState, readState } from '../state.js';
vi.mock('../agents/runner.js', () => ({
    loadSkill: vi.fn((_projectDir, name) => `# ${name} skill`),
    runAgent: vi.fn(async (opts) => {
        const content = '# T-001\n\n## Title\nImplement feature\n\n## Complexity\nM\n';
        if (opts.outputFile) {
            fs.mkdirSync(path.dirname(opts.outputFile), { recursive: true });
            fs.writeFileSync(opts.outputFile, content, 'utf-8');
        }
        return content;
    }),
}));
function makeTmpDir() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'trem-tasks-test-'));
}
function makeApprovedState(tmp, feature = 'add-auth') {
    const specsDir = path.join(tmp, '.trem', 'specs');
    fs.mkdirSync(specsDir, { recursive: true });
    const archFile = path.join(specsDir, `${feature}-arch.md`);
    fs.writeFileSync(archFile, '# Architecture\n\nApproved arch content.\n', 'utf-8');
    writeState(tmp, {
        phase: 'tasks',
        feature,
        path: path.join(specsDir, `2026-05-17-${feature}.md`),
        archFile,
        agents: ['codex'],
        primaryAgent: 'codex',
        projectType: 'backend',
        gates: { spec: 'approved', tdd: 'pending', arch: 'approved', tasks: 'pending', review: 'pending' },
    });
    return archFile;
}
function makePrompts(gate, mcp = 'skip') {
    return {
        gateChoice: async () => gate,
        askMcpPush: async () => mcp,
    };
}
describe('tasksCommand', () => {
    let tmp;
    beforeEach(() => {
        tmp = makeTmpDir();
        fs.mkdirSync(path.join(tmp, '.trem', 'skills'), { recursive: true });
    });
    afterEach(() => {
        fs.rmSync(tmp, { recursive: true, force: true });
    });
    describe('gate check', () => {
        it('exits with error when arch not approved (no state file)', async () => {
            const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {
                throw new Error('process.exit');
            }));
            const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
            await expect(tasksCommand({}, tmp, makePrompts('approve'))).rejects.toThrow('process.exit');
            expect(stderrSpy).toHaveBeenCalledWith(expect.stringContaining('No approved architecture found'));
            expect(exitSpy).toHaveBeenCalledWith(1);
            exitSpy.mockRestore();
            stderrSpy.mockRestore();
        });
        it('exits with error when arch gate is pending', async () => {
            writeState(tmp, {
                phase: 'arch',
                agents: [],
                gates: { spec: 'approved', tdd: 'pending', arch: 'pending', tasks: 'pending', review: 'pending' },
            });
            const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {
                throw new Error('process.exit');
            }));
            const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
            await expect(tasksCommand({}, tmp, makePrompts('approve'))).rejects.toThrow('process.exit');
            expect(stderrSpy).toHaveBeenCalledWith(expect.stringContaining('No approved architecture found'));
            exitSpy.mockRestore();
            stderrSpy.mockRestore();
        });
        it('exits with error when archFile is missing from state', async () => {
            writeState(tmp, {
                phase: 'tasks',
                feature: 'add-auth',
                agents: ['codex'],
                gates: { spec: 'approved', tdd: 'pending', arch: 'approved', tasks: 'pending', review: 'pending' },
            });
            const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {
                throw new Error('process.exit');
            }));
            const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
            await expect(tasksCommand({}, tmp, makePrompts('approve'))).rejects.toThrow('process.exit');
            expect(stderrSpy).toHaveBeenCalledWith(expect.stringContaining('Architecture file not found'));
            exitSpy.mockRestore();
            stderrSpy.mockRestore();
        });
        it('exits with error when archFile does not exist on disk', async () => {
            writeState(tmp, {
                phase: 'tasks',
                feature: 'add-auth',
                archFile: path.join(tmp, '.trem', 'specs', 'missing-arch.md'),
                agents: ['codex'],
                gates: { spec: 'approved', tdd: 'pending', arch: 'approved', tasks: 'pending', review: 'pending' },
            });
            const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {
                throw new Error('process.exit');
            }));
            const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
            await expect(tasksCommand({}, tmp, makePrompts('approve'))).rejects.toThrow('process.exit');
            expect(stderrSpy).toHaveBeenCalledWith(expect.stringContaining('Architecture file not found'));
            exitSpy.mockRestore();
            stderrSpy.mockRestore();
        });
    });
    describe('happy path', () => {
        it('creates tasks directory', async () => {
            makeApprovedState(tmp);
            await tasksCommand({}, tmp, makePrompts('approve'));
            const tasksDir = path.join(tmp, '.trem', 'tasks', 'add-auth');
            expect(fs.existsSync(tasksDir)).toBe(true);
        });
        it('writes at least one task file', async () => {
            makeApprovedState(tmp);
            await tasksCommand({}, tmp, makePrompts('approve'));
            const tasksDir = path.join(tmp, '.trem', 'tasks', 'add-auth');
            const files = fs.readdirSync(tasksDir);
            expect(files.length).toBeGreaterThan(0);
        });
        it('sets gates.tasks to approved on approve', async () => {
            makeApprovedState(tmp);
            await tasksCommand({}, tmp, makePrompts('approve'));
            const state = readState(tmp);
            expect(state.gates.tasks).toBe('approved');
        });
        it('sets phase to execution on approve', async () => {
            makeApprovedState(tmp);
            await tasksCommand({}, tmp, makePrompts('approve'));
            const state = readState(tmp);
            expect(state.phase).toBe('execution');
        });
    });
    describe('gate choices', () => {
        it('does not update state when user aborts', async () => {
            makeApprovedState(tmp);
            await tasksCommand({}, tmp, makePrompts('abort'));
            const state = readState(tmp);
            expect(state.gates.tasks).toBe('pending');
        });
        it('does not update state when user picks edit', async () => {
            makeApprovedState(tmp);
            await tasksCommand({}, tmp, makePrompts('edit'));
            const state = readState(tmp);
            expect(state.gates.tasks).toBe('pending');
        });
        it('asks MCP push option after approval', async () => {
            makeApprovedState(tmp);
            const prompts = {
                gateChoice: async () => 'approve',
                askMcpPush: vi.fn(async () => 'skip'),
            };
            await tasksCommand({}, tmp, prompts);
            expect(prompts.askMcpPush).toHaveBeenCalled();
        });
        it('does not ask MCP push when user aborts', async () => {
            makeApprovedState(tmp);
            const prompts = {
                gateChoice: async () => 'abort',
                askMcpPush: vi.fn(async () => 'skip'),
            };
            await tasksCommand({}, tmp, prompts);
            expect(prompts.askMcpPush).not.toHaveBeenCalled();
        });
        it('prints MCP not configured when user picks push', async () => {
            makeApprovedState(tmp);
            const stdoutSpy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
            await tasksCommand({}, tmp, makePrompts('approve', 'push'));
            expect(stdoutSpy).toHaveBeenCalledWith(expect.stringContaining('No MCP integration configured'));
            stdoutSpy.mockRestore();
        });
    });
});
//# sourceMappingURL=tasks.test.js.map