import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readState, writeState, StateSchema } from './state.js';
function makeTmpDir() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'trem-state-test-'));
}
describe('state', () => {
    let tmpDir;
    beforeEach(() => {
        tmpDir = makeTmpDir();
    });
    it('returns defaults when state file is missing', () => {
        const state = readState(tmpDir);
        expect(state.phase).toBe('init');
        expect(state.agents).toEqual([]);
        expect(state.gates.spec).toBe('pending');
        expect(state.gates.tdd).toBe('pending');
        expect(state.gates.arch).toBe('pending');
        expect(state.gates.tasks).toBe('pending');
        expect(state.gates.review).toBe('pending');
        expect(state.feature).toBeUndefined();
        expect(state.primaryAgent).toBeUndefined();
        expect(state.projectType).toBeUndefined();
        expect(state.tddFile).toBeUndefined();
    });
    it('write/read round-trip persists all fields', () => {
        const stateIn = StateSchema.parse({
            phase: 'spec',
            feature: 'add-auth',
            path: '2026-05-17-add-auth',
            agents: ['codex', 'claude'],
            primaryAgent: 'codex',
            projectType: 'backend',
            tddFile: '.trem/docs/2026-05-17-add-auth-tdd.md',
            gates: { spec: 'approved', tdd: 'pending', arch: 'pending', tasks: 'pending', review: 'pending' },
        });
        writeState(tmpDir, stateIn);
        const stateOut = readState(tmpDir);
        expect(stateOut).toEqual(stateIn);
    });
    it('creates .trem/ directory on write if it does not exist', () => {
        const state = StateSchema.parse({});
        writeState(tmpDir, state);
        expect(fs.existsSync(path.join(tmpDir, '.trem', 'state.json'))).toBe(true);
    });
    it('throws on corrupted JSON', () => {
        fs.mkdirSync(path.join(tmpDir, '.trem'));
        fs.writeFileSync(path.join(tmpDir, '.trem', 'state.json'), '{not valid json', 'utf-8');
        expect(() => readState(tmpDir)).toThrow(/corrupted JSON/);
    });
    it('throws on invalid schema (unknown phase value)', () => {
        fs.mkdirSync(path.join(tmpDir, '.trem'));
        fs.writeFileSync(path.join(tmpDir, '.trem', 'state.json'), JSON.stringify({ phase: 'not-a-real-phase' }), 'utf-8');
        expect(() => readState(tmpDir)).toThrow();
    });
});
//# sourceMappingURL=state.test.js.map