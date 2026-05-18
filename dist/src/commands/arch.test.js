import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { archCommand } from './arch.js';
import { writeState, readState } from '../state.js';
vi.mock('../agents/runner.js', () => ({
    loadSkill: vi.fn((_projectDir, name) => `# ${name} skill`),
    runAgent: vi.fn(async (opts) => {
        const content = '# Architecture\n\nThis is the generated architecture document.\n';
        if (opts.outputFile) {
            fs.mkdirSync(path.dirname(opts.outputFile), { recursive: true });
            fs.writeFileSync(opts.outputFile, content, 'utf-8');
        }
        return content;
    }),
}));
function makeTmpDir() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'trem-arch-test-'));
}
function makeApprovedState(tmp, feature = 'add-auth') {
    const specsDir = path.join(tmp, '.trem', 'specs');
    fs.mkdirSync(specsDir, { recursive: true });
    const specFile = path.join(specsDir, `2026-05-17-${feature}.md`);
    fs.writeFileSync(specFile, '# Spec\n\nApproved spec content.\n', 'utf-8');
    writeState(tmp, {
        phase: 'arch',
        feature,
        path: specFile,
        agents: ['codex'],
        primaryAgent: 'codex',
        projectType: 'backend',
        gates: { spec: 'approved', tdd: 'pending', arch: 'pending', tasks: 'pending', review: 'pending' },
    });
    return specFile;
}
function makePrompts(gate) {
    return {
        gateChoice: async () => gate,
    };
}
describe('archCommand', () => {
    let tmp;
    beforeEach(() => {
        tmp = makeTmpDir();
        fs.mkdirSync(path.join(tmp, '.trem', 'skills'), { recursive: true });
    });
    afterEach(() => {
        fs.rmSync(tmp, { recursive: true, force: true });
    });
    describe('gate check', () => {
        it('exits with error when spec not approved (no state file)', async () => {
            const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {
                throw new Error('process.exit');
            }));
            const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
            await expect(archCommand({}, tmp, makePrompts('approve'))).rejects.toThrow('process.exit');
            expect(stderrSpy).toHaveBeenCalledWith(expect.stringContaining('No approved spec found'));
            expect(exitSpy).toHaveBeenCalledWith(1);
            exitSpy.mockRestore();
            stderrSpy.mockRestore();
        });
        it('exits with error when spec gate is pending', async () => {
            writeState(tmp, {
                phase: 'init',
                agents: [],
                gates: { spec: 'pending', tdd: 'pending', arch: 'pending', tasks: 'pending', review: 'pending' },
            });
            const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {
                throw new Error('process.exit');
            }));
            const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
            await expect(archCommand({}, tmp, makePrompts('approve'))).rejects.toThrow('process.exit');
            expect(stderrSpy).toHaveBeenCalledWith(expect.stringContaining('No approved spec found'));
            exitSpy.mockRestore();
            stderrSpy.mockRestore();
        });
        it('exits with error when spec file is missing from disk', async () => {
            writeState(tmp, {
                phase: 'arch',
                feature: 'add-auth',
                path: path.join(tmp, '.trem', 'specs', 'missing.md'),
                agents: ['codex'],
                gates: { spec: 'approved', tdd: 'pending', arch: 'pending', tasks: 'pending', review: 'pending' },
            });
            const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {
                throw new Error('process.exit');
            }));
            const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
            await expect(archCommand({}, tmp, makePrompts('approve'))).rejects.toThrow('process.exit');
            expect(stderrSpy).toHaveBeenCalledWith(expect.stringContaining('Spec file not found'));
            exitSpy.mockRestore();
            stderrSpy.mockRestore();
        });
    });
    describe('happy path', () => {
        it('writes architecture file to .trem/specs/', async () => {
            makeApprovedState(tmp);
            await archCommand({}, tmp, makePrompts('approve'));
            const archFile = path.join(tmp, '.trem', 'specs', 'add-auth-arch.md');
            expect(fs.existsSync(archFile)).toBe(true);
        });
        it('writes ADR file to .trem/decisions/', async () => {
            makeApprovedState(tmp);
            await archCommand({}, tmp, makePrompts('approve'));
            const decisionsDir = path.join(tmp, '.trem', 'decisions');
            expect(fs.existsSync(decisionsDir)).toBe(true);
            const files = fs.readdirSync(decisionsDir);
            expect(files.some(f => f.startsWith('ADR-001-'))).toBe(true);
        });
        it('increments ADR number when decisions/ already has ADR files', async () => {
            const decisionsDir = path.join(tmp, '.trem', 'decisions');
            fs.mkdirSync(decisionsDir, { recursive: true });
            fs.writeFileSync(path.join(decisionsDir, 'ADR-001-old.md'), '# ADR 001', 'utf-8');
            makeApprovedState(tmp);
            await archCommand({}, tmp, makePrompts('approve'));
            const files = fs.readdirSync(decisionsDir);
            expect(files.some(f => f.startsWith('ADR-002-'))).toBe(true);
        });
        it('sets gates.arch to approved on approve', async () => {
            makeApprovedState(tmp);
            await archCommand({}, tmp, makePrompts('approve'));
            const state = readState(tmp);
            expect(state.gates.arch).toBe('approved');
        });
        it('sets archFile in state on approve', async () => {
            makeApprovedState(tmp);
            await archCommand({}, tmp, makePrompts('approve'));
            const state = readState(tmp);
            expect(state.archFile).toContain('add-auth-arch.md');
        });
        it('sets phase to tasks on approve', async () => {
            makeApprovedState(tmp);
            await archCommand({}, tmp, makePrompts('approve'));
            const state = readState(tmp);
            expect(state.phase).toBe('tasks');
        });
    });
    describe('gate choices', () => {
        it('does not update state when user aborts', async () => {
            makeApprovedState(tmp);
            await archCommand({}, tmp, makePrompts('abort'));
            const state = readState(tmp);
            expect(state.gates.arch).toBe('pending');
        });
        it('does not update state when user picks edit', async () => {
            makeApprovedState(tmp);
            await archCommand({}, tmp, makePrompts('edit'));
            const state = readState(tmp);
            expect(state.gates.arch).toBe('pending');
        });
        it('keeps arch file when user aborts', async () => {
            makeApprovedState(tmp);
            await archCommand({}, tmp, makePrompts('abort'));
            const archFile = path.join(tmp, '.trem', 'specs', 'add-auth-arch.md');
            expect(fs.existsSync(archFile)).toBe(true);
        });
    });
});
//# sourceMappingURL=arch.test.js.map