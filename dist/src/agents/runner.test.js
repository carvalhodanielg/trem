import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { runAgent, loadSkill, buildPrompt } from './runner.js';
import { writeState } from '../state.js';
function makeTmpDir() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'trem-runner-test-'));
}
function makeStubAdapter(output = 'stub output') {
    const calls = [];
    const adapter = {
        name: 'stub',
        async isAvailable() { return true; },
        async run(promptFile) {
            calls.push(fs.readFileSync(promptFile, 'utf-8'));
            return output;
        },
    };
    return { adapter, calls };
}
describe('loadSkill', () => {
    it('prefers local .trem/skills over bundled', () => {
        const dir = makeTmpDir();
        fs.mkdirSync(path.join(dir, '.trem', 'skills'), { recursive: true });
        fs.writeFileSync(path.join(dir, '.trem', 'skills', 'spec.md'), 'local skill', 'utf-8');
        expect(loadSkill(dir, 'spec.md')).toBe('local skill');
    });
    it('falls back to bundled common skill when local is absent', () => {
        const dir = makeTmpDir();
        fs.mkdirSync(path.join(dir, '.trem', 'skills'), { recursive: true });
        const result = loadSkill(dir, 'spec.md');
        expect(result.length).toBeGreaterThan(0);
    });
    it('throws if skill not found in either location', () => {
        const dir = makeTmpDir();
        fs.mkdirSync(path.join(dir, '.trem', 'skills'), { recursive: true });
        expect(() => loadSkill(dir, 'nonexistent.md')).toThrow('Skill not found: nonexistent.md');
    });
});
describe('buildPrompt', () => {
    it('produces the correct system/task structure', () => {
        const result = buildPrompt('my skill', 'my context', 'my artifact', 'my instruction');
        expect(result).toBe('SYSTEM: my skill\n\n---\n\nTASK:\nmy context\nmy artifact\nmy instruction');
    });
});
describe('runAgent', () => {
    it('dispatches to the adapter matching state.primaryAgent', async () => {
        const dir = makeTmpDir();
        fs.mkdirSync(path.join(dir, '.trem'), { recursive: true });
        writeState(dir, { phase: 'spec', primaryAgent: 'claude', agents: ['claude'], gates: { spec: 'pending', tdd: 'pending', arch: 'pending', tasks: 'pending', review: 'pending' } });
        const { adapter: claudeStub, calls: claudeCalls } = makeStubAdapter('claude result');
        const { adapter: codexStub, calls: codexCalls } = makeStubAdapter('codex result');
        const adapters = { codex: codexStub, claude: claudeStub, cursor: codexStub };
        const result = await runAgent({ projectDir: dir, skill: 'sk', artifact: 'art', instruction: 'do it' }, adapters);
        expect(result).toBe('claude result');
        expect(claudeCalls).toHaveLength(1);
        expect(codexCalls).toHaveLength(0);
    });
    it('defaults to codex adapter when no primaryAgent is set', async () => {
        const dir = makeTmpDir();
        fs.mkdirSync(path.join(dir, '.trem'), { recursive: true });
        writeState(dir, { phase: 'init', agents: [], gates: { spec: 'pending', tdd: 'pending', arch: 'pending', tasks: 'pending', review: 'pending' } });
        const { adapter: codexStub, calls } = makeStubAdapter('codex default');
        const adapters = { codex: codexStub, claude: codexStub, cursor: codexStub };
        const result = await runAgent({ projectDir: dir, skill: 'sk', artifact: 'art', instruction: 'do it' }, adapters);
        expect(result).toBe('codex default');
        expect(calls).toHaveLength(1);
    });
    it('includes context.md content in the prompt when present', async () => {
        const dir = makeTmpDir();
        fs.mkdirSync(path.join(dir, '.trem'), { recursive: true });
        fs.writeFileSync(path.join(dir, '.trem', 'context.md'), 'project context here', 'utf-8');
        writeState(dir, { phase: 'spec', primaryAgent: 'codex', agents: ['codex'], gates: { spec: 'pending', tdd: 'pending', arch: 'pending', tasks: 'pending', review: 'pending' } });
        const { adapter: stub, calls } = makeStubAdapter();
        const adapters = { codex: stub, claude: stub, cursor: stub };
        await runAgent({ projectDir: dir, skill: 'sk', artifact: 'art', instruction: 'do it' }, adapters);
        expect(calls[0]).toContain('project context here');
    });
    it('omits context section when context.md is absent', async () => {
        const dir = makeTmpDir();
        fs.mkdirSync(path.join(dir, '.trem'), { recursive: true });
        writeState(dir, { phase: 'spec', primaryAgent: 'codex', agents: ['codex'], gates: { spec: 'pending', tdd: 'pending', arch: 'pending', tasks: 'pending', review: 'pending' } });
        const { adapter: stub, calls } = makeStubAdapter();
        const adapters = { codex: stub, claude: stub, cursor: stub };
        await runAgent({ projectDir: dir, skill: 'my-skill', artifact: 'my-artifact', instruction: 'my-instruction' }, adapters);
        expect(calls[0]).toContain('my-skill');
        expect(calls[0]).toContain('my-artifact');
        expect(calls[0]).toContain('my-instruction');
    });
    it('throws with error message when adapter fails', async () => {
        const dir = makeTmpDir();
        fs.mkdirSync(path.join(dir, '.trem'), { recursive: true });
        writeState(dir, { phase: 'spec', primaryAgent: 'codex', agents: ['codex'], gates: { spec: 'pending', tdd: 'pending', arch: 'pending', tasks: 'pending', review: 'pending' } });
        const failingAdapter = {
            name: 'failing',
            async isAvailable() { return true; },
            async run() { throw new Error('codex adapter failed: timed out'); },
        };
        const adapters = { codex: failingAdapter, claude: failingAdapter, cursor: failingAdapter };
        await expect(runAgent({ projectDir: dir, skill: 'sk', artifact: 'art', instruction: 'do it' }, adapters)).rejects.toThrow('codex adapter failed: timed out');
    });
    it('cleans up the temp prompt file after the call', async () => {
        const dir = makeTmpDir();
        fs.mkdirSync(path.join(dir, '.trem'), { recursive: true });
        writeState(dir, { phase: 'spec', primaryAgent: 'codex', agents: ['codex'], gates: { spec: 'pending', tdd: 'pending', arch: 'pending', tasks: 'pending', review: 'pending' } });
        let capturedTmpFile = '';
        const stub = {
            name: 'stub',
            async isAvailable() { return true; },
            async run(promptFile) {
                capturedTmpFile = promptFile;
                return 'ok';
            },
        };
        const adapters = { codex: stub, claude: stub, cursor: stub };
        await runAgent({ projectDir: dir, skill: 'sk', artifact: 'art', instruction: 'do it' }, adapters);
        expect(fs.existsSync(capturedTmpFile)).toBe(false);
    });
});
//# sourceMappingURL=runner.test.js.map