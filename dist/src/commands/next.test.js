import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { nextCommand } from './next.js';
import { writeState } from '../state.js';
vi.mock('./spec.js', () => ({ specCommand: vi.fn(async () => { }) }));
vi.mock('./tdd.js', () => ({ tddCommand: vi.fn(async () => { }) }));
vi.mock('./arch.js', () => ({ archCommand: vi.fn(async () => { }) }));
vi.mock('./tasks.js', () => ({ tasksCommand: vi.fn(async () => { }) }));
vi.mock('./review.js', () => ({ reviewCommand: vi.fn(async () => { }) }));
import { specCommand } from './spec.js';
import { tddCommand } from './tdd.js';
import { archCommand } from './arch.js';
import { tasksCommand } from './tasks.js';
import { reviewCommand } from './review.js';
function makeTmpDir() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'trem-next-test-'));
}
function stubPrompts(branch = 'tdd') {
    return { chooseBranch: async () => branch };
}
function makeState(tmp, phase) {
    fs.mkdirSync(path.join(tmp, '.trem'), { recursive: true });
    fs.writeFileSync(path.join(tmp, '.trem', 'config.yaml'), 'project:\n  name: test\n', 'utf-8');
    writeState(tmp, {
        phase: phase,
        agents: ['codex'],
        primaryAgent: 'codex',
        gates: { spec: 'pending', tdd: 'pending', arch: 'pending', tasks: 'pending', review: 'pending' },
    });
}
describe('nextCommand', () => {
    let tmp;
    beforeEach(() => {
        tmp = makeTmpDir();
        vi.clearAllMocks();
    });
    afterEach(() => {
        fs.rmSync(tmp, { recursive: true, force: true });
    });
    it('exits with error when state is missing', async () => {
        const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {
            throw new Error('process.exit');
        }));
        const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
        await expect(nextCommand(tmp, stubPrompts())).rejects.toThrow('process.exit');
        expect(stderrSpy).toHaveBeenCalledWith(expect.stringContaining('not initialized'));
        expect(exitSpy).toHaveBeenCalledWith(1);
        exitSpy.mockRestore();
        stderrSpy.mockRestore();
    });
    it('calls specCommand when phase is init', async () => {
        makeState(tmp, 'init');
        await nextCommand(tmp, stubPrompts());
        expect(specCommand).toHaveBeenCalledWith(undefined, {}, tmp);
    });
    it('calls tddCommand when phase is spec and branch is tdd', async () => {
        makeState(tmp, 'spec');
        await nextCommand(tmp, stubPrompts('tdd'));
        expect(tddCommand).toHaveBeenCalledWith({}, tmp);
    });
    it('calls archCommand when phase is spec and branch is arch', async () => {
        makeState(tmp, 'spec');
        await nextCommand(tmp, stubPrompts('arch'));
        expect(archCommand).toHaveBeenCalledWith({}, tmp);
    });
    it('calls tddCommand when phase is tdd_or_arch and branch is tdd', async () => {
        makeState(tmp, 'tdd_or_arch');
        await nextCommand(tmp, stubPrompts('tdd'));
        expect(tddCommand).toHaveBeenCalledWith({}, tmp);
    });
    it('calls archCommand when phase is tdd_or_arch and branch is arch', async () => {
        makeState(tmp, 'tdd_or_arch');
        await nextCommand(tmp, stubPrompts('arch'));
        expect(archCommand).toHaveBeenCalledWith({}, tmp);
    });
    it('calls tasksCommand when phase is arch', async () => {
        makeState(tmp, 'arch');
        await nextCommand(tmp, stubPrompts());
        expect(tasksCommand).toHaveBeenCalledWith({}, tmp);
    });
    it('calls reviewCommand when phase is tasks', async () => {
        makeState(tmp, 'tasks');
        await nextCommand(tmp, stubPrompts());
        expect(reviewCommand).toHaveBeenCalledWith({}, tmp);
    });
    it('calls reviewCommand when phase is execution', async () => {
        makeState(tmp, 'execution');
        await nextCommand(tmp, stubPrompts());
        expect(reviewCommand).toHaveBeenCalledWith({}, tmp);
    });
    it('prints completion message and calls no command when phase is tdd', async () => {
        makeState(tmp, 'tdd');
        const stdoutSpy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
        await nextCommand(tmp, stubPrompts());
        expect(stdoutSpy).toHaveBeenCalledWith(expect.stringContaining('complete'));
        expect(specCommand).not.toHaveBeenCalled();
        expect(tddCommand).not.toHaveBeenCalled();
        expect(archCommand).not.toHaveBeenCalled();
        stdoutSpy.mockRestore();
    });
    it('prints completion message and calls no command when phase is review', async () => {
        makeState(tmp, 'review');
        const stdoutSpy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
        await nextCommand(tmp, stubPrompts());
        expect(stdoutSpy).toHaveBeenCalledWith(expect.stringContaining('complete'));
        expect(reviewCommand).not.toHaveBeenCalled();
        stdoutSpy.mockRestore();
    });
    it('prints completion message and calls no command when phase is done', async () => {
        makeState(tmp, 'done');
        const stdoutSpy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
        await nextCommand(tmp, stubPrompts());
        expect(stdoutSpy).toHaveBeenCalledWith(expect.stringContaining('complete'));
        expect(reviewCommand).not.toHaveBeenCalled();
        stdoutSpy.mockRestore();
    });
});
//# sourceMappingURL=next.test.js.map