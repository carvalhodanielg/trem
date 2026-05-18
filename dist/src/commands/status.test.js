import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { statusCommand } from './status.js';
import { writeState } from '../state.js';
function makeTmpDir() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'trem-status-test-'));
}
function initProject(tmp) {
    const tremDir = path.join(tmp, '.trem');
    fs.mkdirSync(tremDir, { recursive: true });
    fs.writeFileSync(path.join(tremDir, 'config.yaml'), 'project:\n  name: test\n  type: backend\n', 'utf-8');
}
describe('statusCommand', () => {
    let tmp;
    let stdoutLines;
    beforeEach(() => {
        tmp = makeTmpDir();
        stdoutLines = [];
        vi.spyOn(process.stdout, 'write').mockImplementation((msg) => {
            stdoutLines.push(String(msg));
            return true;
        });
    });
    afterEach(() => {
        vi.restoreAllMocks();
        fs.rmSync(tmp, { recursive: true, force: true });
    });
    describe('uninitialized project', () => {
        it('prints not initialized message when no config.yaml', () => {
            statusCommand(tmp);
            const output = stdoutLines.join('');
            expect(output).toContain('not initialized');
        });
        it('does not throw when state file is missing', () => {
            expect(() => statusCommand(tmp)).not.toThrow();
        });
    });
    describe('initialized project', () => {
        it('prints phase', () => {
            initProject(tmp);
            writeState(tmp, {
                phase: 'arch',
                feature: 'add-auth',
                agents: ['codex'],
                primaryAgent: 'codex',
                projectType: 'backend',
                gates: { spec: 'approved', tdd: 'pending', arch: 'pending', tasks: 'pending', review: 'pending' },
            });
            statusCommand(tmp);
            const output = stdoutLines.join('');
            expect(output).toContain('arch');
        });
        it('prints project type', () => {
            initProject(tmp);
            writeState(tmp, {
                phase: 'init',
                agents: ['codex'],
                projectType: 'backend',
                gates: { spec: 'pending', tdd: 'pending', arch: 'pending', tasks: 'pending', review: 'pending' },
            });
            statusCommand(tmp);
            const output = stdoutLines.join('');
            expect(output).toContain('backend');
        });
        it('prints agents and primary', () => {
            initProject(tmp);
            writeState(tmp, {
                phase: 'init',
                agents: ['codex', 'claude'],
                primaryAgent: 'codex',
                projectType: 'backend',
                gates: { spec: 'pending', tdd: 'pending', arch: 'pending', tasks: 'pending', review: 'pending' },
            });
            statusCommand(tmp);
            const output = stdoutLines.join('');
            expect(output).toContain('codex');
            expect(output).toContain('claude');
        });
        it('prints all gate statuses', () => {
            initProject(tmp);
            writeState(tmp, {
                phase: 'arch',
                agents: ['codex'],
                gates: { spec: 'approved', tdd: 'pending', arch: 'pending', tasks: 'pending', review: 'pending' },
            });
            statusCommand(tmp);
            const output = stdoutLines.join('');
            expect(output).toContain('spec');
            expect(output).toContain('tdd');
            expect(output).toContain('arch');
            expect(output).toContain('tasks');
            expect(output).toContain('review');
        });
    });
    describe('next command', () => {
        const cases = [
            { phase: 'init', expected: 'trem spec' },
            { phase: 'spec', expected: 'trem tdd' },
            { phase: 'tdd_or_arch', expected: 'trem tdd' },
            { phase: 'arch', expected: 'trem tasks' },
            { phase: 'tasks', expected: 'trem review' },
            { phase: 'execution', expected: 'trem review' },
            { phase: 'review', expected: 'done' },
            { phase: 'done', expected: 'done' },
        ];
        for (const { phase, expected } of cases) {
            it(`shows "${expected}" when phase is "${phase}"`, () => {
                initProject(tmp);
                writeState(tmp, {
                    phase: phase,
                    agents: [],
                    gates: { spec: 'pending', tdd: 'pending', arch: 'pending', tasks: 'pending', review: 'pending' },
                });
                statusCommand(tmp);
                const output = stdoutLines.join('');
                expect(output).toContain(expected);
            });
        }
    });
    describe('file listings', () => {
        it('lists spec files from .trem/specs/', () => {
            initProject(tmp);
            const specsDir = path.join(tmp, '.trem', 'specs');
            fs.mkdirSync(specsDir, { recursive: true });
            fs.writeFileSync(path.join(specsDir, '2026-05-17-add-auth.md'), '# spec', 'utf-8');
            writeState(tmp, {
                phase: 'arch',
                agents: [],
                gates: { spec: 'approved', tdd: 'pending', arch: 'pending', tasks: 'pending', review: 'pending' },
            });
            statusCommand(tmp);
            const output = stdoutLines.join('');
            expect(output).toContain('2026-05-17-add-auth.md');
        });
        it('lists TDD files from .trem/docs/', () => {
            initProject(tmp);
            const docsDir = path.join(tmp, '.trem', 'docs');
            fs.mkdirSync(docsDir, { recursive: true });
            fs.writeFileSync(path.join(docsDir, 'add-auth-tdd.md'), '# tdd', 'utf-8');
            writeState(tmp, {
                phase: 'tdd',
                agents: [],
                gates: { spec: 'approved', tdd: 'approved', arch: 'pending', tasks: 'pending', review: 'pending' },
            });
            statusCommand(tmp);
            const output = stdoutLines.join('');
            expect(output).toContain('add-auth-tdd.md');
        });
        it('does not error when specs dir is missing', () => {
            initProject(tmp);
            writeState(tmp, {
                phase: 'init',
                agents: [],
                gates: { spec: 'pending', tdd: 'pending', arch: 'pending', tasks: 'pending', review: 'pending' },
            });
            expect(() => statusCommand(tmp)).not.toThrow();
        });
    });
});
//# sourceMappingURL=status.test.js.map