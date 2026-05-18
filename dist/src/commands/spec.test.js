import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { specCommand } from './spec.js';
import { writeState, readState } from '../state.js';
vi.mock('../agents/runner.js', () => ({
    loadSkill: vi.fn(() => '# Spec skill'),
    runAgent: vi.fn(async (opts) => {
        const content = '# Spec\n\nThis is the generated spec.\n';
        if (opts.outputFile) {
            fs.mkdirSync(path.dirname(opts.outputFile), { recursive: true });
            fs.writeFileSync(opts.outputFile, content, 'utf-8');
        }
        return content;
    }),
}));
function makeTmpDir() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'trem-spec-test-'));
}
function makePrompts(choice) {
    return {
        askIdea: async () => 'add JWT authentication',
        gateChoice: async () => choice,
    };
}
describe('specCommand', () => {
    let tmp;
    beforeEach(() => {
        tmp = makeTmpDir();
        fs.mkdirSync(path.join(tmp, '.trem', 'skills'), { recursive: true });
        writeState(tmp, {
            phase: 'init',
            agents: ['codex'],
            primaryAgent: 'codex',
            projectType: 'backend',
            gates: { spec: 'pending', tdd: 'pending', arch: 'pending', tasks: 'pending', review: 'pending' },
        });
    });
    afterEach(() => {
        fs.rmSync(tmp, { recursive: true, force: true });
    });
    it('writes spec file from CLI argument', async () => {
        await specCommand('add JWT authentication', {}, tmp, makePrompts('stop'));
        const specsDir = path.join(tmp, '.trem', 'specs');
        const files = fs.readdirSync(specsDir);
        expect(files.length).toBe(1);
        expect(files[0]).toMatch(/add-jwt-authentication/);
    });
    it('writes spec file from --file option', async () => {
        const ideaFile = path.join(tmp, 'idea.txt');
        fs.writeFileSync(ideaFile, 'add OAuth2 login');
        await specCommand(undefined, { file: ideaFile }, tmp, makePrompts('stop'));
        const files = fs.readdirSync(path.join(tmp, '.trem', 'specs'));
        expect(files.length).toBe(1);
    });
    it('sets gates.spec to approved on any non-abort/edit choice', async () => {
        await specCommand('add JWT authentication', {}, tmp, makePrompts('stop'));
        const state = readState(tmp);
        expect(state.gates.spec).toBe('approved');
    });
    it('sets phase to tdd_or_arch when user picks stop', async () => {
        await specCommand('add JWT authentication', {}, tmp, makePrompts('stop'));
        const state = readState(tmp);
        expect(state.phase).toBe('tdd_or_arch');
    });
    it('sets phase to tdd when user picks tdd', async () => {
        await specCommand('add JWT authentication', {}, tmp, makePrompts('tdd'));
        const state = readState(tmp);
        expect(state.phase).toBe('tdd');
    });
    it('sets phase to arch when user picks arch', async () => {
        await specCommand('add JWT authentication', {}, tmp, makePrompts('arch'));
        const state = readState(tmp);
        expect(state.phase).toBe('arch');
    });
    it('does not update state when user aborts', async () => {
        await specCommand('add JWT authentication', {}, tmp, makePrompts('abort'));
        const state = readState(tmp);
        expect(state.gates.spec).toBe('pending');
        expect(state.phase).toBe('init');
    });
    it('does not update state when user picks edit', async () => {
        await specCommand('add JWT authentication', {}, tmp, makePrompts('edit'));
        const state = readState(tmp);
        expect(state.gates.spec).toBe('pending');
    });
    it('stores feature slug in state', async () => {
        await specCommand('add JWT authentication', {}, tmp, makePrompts('arch'));
        const state = readState(tmp);
        expect(state.feature).toBe('add-jwt-authentication');
    });
    it('stores spec file path in state', async () => {
        await specCommand('add JWT authentication', {}, tmp, makePrompts('arch'));
        const state = readState(tmp);
        expect(state.path).toContain('add-jwt-authentication');
    });
});
//# sourceMappingURL=spec.test.js.map