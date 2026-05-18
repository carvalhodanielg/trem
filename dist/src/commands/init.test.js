import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { initCommand } from './init.js';
import { readState } from '../state.js';
function makeTmpDir() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'trem-init-test-'));
}
function makePrompts(overrides = {}) {
    return {
        selectAgents: vi.fn().mockResolvedValue(['codex']),
        selectPrimary: vi.fn().mockResolvedValue('codex'),
        selectType: vi.fn().mockResolvedValue('backend'),
        confirm: vi.fn().mockResolvedValue(true),
        ...overrides,
    };
}
describe('initCommand', () => {
    let tmpDir;
    let stderrOutput;
    let stdoutOutput;
    let stderrSpy;
    let stdoutSpy;
    let exitSpy;
    beforeEach(() => {
        tmpDir = makeTmpDir();
        stderrOutput = '';
        stdoutOutput = '';
        stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation((s) => {
            stderrOutput += String(s);
            return true;
        });
        stdoutSpy = vi.spyOn(process.stdout, 'write').mockImplementation((s) => {
            stdoutOutput += String(s);
            return true;
        });
        exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {
            throw new Error('process.exit called');
        }));
    });
    afterEach(() => {
        stderrSpy.mockRestore();
        stdoutSpy.mockRestore();
        exitSpy.mockRestore();
        fs.rmSync(tmpDir, { recursive: true, force: true });
    });
    it('creates the .trem directory structure on a fresh project', async () => {
        const prompts = makePrompts();
        await initCommand({}, tmpDir, prompts);
        for (const sub of ['skills', 'specs', 'tasks', 'decisions', 'docs']) {
            expect(fs.existsSync(path.join(tmpDir, '.trem', sub))).toBe(true);
        }
    });
    it('writes config.yaml with correct content', async () => {
        const prompts = makePrompts();
        await initCommand({}, tmpDir, prompts);
        const config = fs.readFileSync(path.join(tmpDir, '.trem', 'config.yaml'), 'utf-8');
        expect(config).toContain('type: backend');
        expect(config).toContain('- codex');
        expect(config).toContain('primary: codex');
        expect(config).toContain('provider: null');
    });
    it('initializes state.json with correct phase and agent info', async () => {
        const prompts = makePrompts();
        await initCommand({}, tmpDir, prompts);
        const state = readState(tmpDir);
        expect(state.phase).toBe('init');
        expect(state.agents).toEqual(['codex']);
        expect(state.primaryAgent).toBe('codex');
        expect(state.projectType).toBe('backend');
    });
    it('generates AGENTS.md when codex is selected', async () => {
        const prompts = makePrompts();
        await initCommand({}, tmpDir, prompts);
        const agentsMd = path.join(tmpDir, 'AGENTS.md');
        expect(fs.existsSync(agentsMd)).toBe(true);
        const content = fs.readFileSync(agentsMd, 'utf-8');
        expect(content).toContain('trem workflow');
        expect(content).toContain('Never write code without an approved spec');
    });
    it('generates CLAUDE.md when claude is selected', async () => {
        const prompts = makePrompts({ selectAgents: vi.fn().mockResolvedValue(['claude']) });
        await initCommand({}, tmpDir, prompts);
        expect(fs.existsSync(path.join(tmpDir, 'CLAUDE.md'))).toBe(true);
        expect(fs.existsSync(path.join(tmpDir, 'AGENTS.md'))).toBe(false);
    });
    it('generates .cursorrules when cursor is selected', async () => {
        const prompts = makePrompts({ selectAgents: vi.fn().mockResolvedValue(['cursor']) });
        await initCommand({}, tmpDir, prompts);
        const cursorrules = path.join(tmpDir, '.cursorrules');
        expect(fs.existsSync(cursorrules)).toBe(true);
        const content = fs.readFileSync(cursorrules, 'utf-8');
        expect(content).toContain('Never write code without an approved spec');
    });
    it('generates all three instruction files when all agents are selected', async () => {
        const prompts = makePrompts({
            selectAgents: vi.fn().mockResolvedValue(['codex', 'claude', 'cursor']),
            selectPrimary: vi.fn().mockResolvedValue('codex'),
        });
        await initCommand({}, tmpDir, prompts);
        expect(fs.existsSync(path.join(tmpDir, 'AGENTS.md'))).toBe(true);
        expect(fs.existsSync(path.join(tmpDir, 'CLAUDE.md'))).toBe(true);
        expect(fs.existsSync(path.join(tmpDir, '.cursorrules'))).toBe(true);
    });
    it('copies bundled skills to .trem/skills/', async () => {
        const prompts = makePrompts();
        await initCommand({}, tmpDir, prompts);
        const skillsDir = path.join(tmpDir, '.trem', 'skills');
        const files = fs.readdirSync(skillsDir);
        expect(files.length).toBeGreaterThan(0);
        expect(files).toContain('spec.md');
        expect(files).toContain('arch.md');
    });
    it('does not overwrite existing skill files', async () => {
        const skillsDir = path.join(tmpDir, '.trem', 'skills');
        fs.mkdirSync(skillsDir, { recursive: true });
        const customSpec = '# Custom spec\nmy custom content';
        fs.writeFileSync(path.join(skillsDir, 'spec.md'), customSpec, 'utf-8');
        const prompts = makePrompts();
        await initCommand({}, tmpDir, prompts);
        const afterContent = fs.readFileSync(path.join(skillsDir, 'spec.md'), 'utf-8');
        expect(afterContent).toBe(customSpec);
    });
    it('generates context.md in .trem/', async () => {
        const prompts = makePrompts();
        await initCommand({}, tmpDir, prompts);
        expect(fs.existsSync(path.join(tmpDir, '.trem', 'context.md'))).toBe(true);
    });
    it('accepts --type flag and skips type prompt', async () => {
        const prompts = makePrompts();
        await initCommand({ type: 'frontend' }, tmpDir, prompts);
        expect(prompts.selectType).not.toHaveBeenCalled();
        const state = readState(tmpDir);
        expect(state.projectType).toBe('frontend');
    });
    it('accepts --agents flag and skips agent prompt', async () => {
        const prompts = makePrompts();
        await initCommand({ agents: 'claude' }, tmpDir, prompts);
        expect(prompts.selectAgents).not.toHaveBeenCalled();
        expect(fs.existsSync(path.join(tmpDir, 'CLAUDE.md'))).toBe(true);
    });
    it('accepts multiple agents via --agents flag', async () => {
        const prompts = makePrompts();
        await initCommand({ agents: 'codex,claude' }, tmpDir, prompts);
        expect(fs.existsSync(path.join(tmpDir, 'AGENTS.md'))).toBe(true);
        expect(fs.existsSync(path.join(tmpDir, 'CLAUDE.md'))).toBe(true);
    });
    it('throws on unknown agent in --agents flag', async () => {
        const prompts = makePrompts();
        await expect(initCommand({ agents: 'invalid' }, tmpDir, prompts)).rejects.toThrow('Unknown agent');
    });
    it('throws on unknown type in --type flag', async () => {
        const prompts = makePrompts();
        await expect(initCommand({ type: 'unknown' }, tmpDir, prompts)).rejects.toThrow('Unknown project type');
    });
    it('prompts for confirmation when already initialized without --force', async () => {
        const prompts = makePrompts();
        await initCommand({}, tmpDir, prompts);
        const prompts2 = makePrompts({ confirm: vi.fn().mockResolvedValue(false) });
        await initCommand({}, tmpDir, prompts2);
        expect(prompts2.confirm).toHaveBeenCalled();
        expect(stderrOutput).toContain('Aborted');
    });
    it('skips confirmation when --force is set', async () => {
        const prompts = makePrompts();
        await initCommand({}, tmpDir, prompts);
        const prompts2 = makePrompts();
        await initCommand({ force: true }, tmpDir, prompts2);
        expect(prompts2.confirm).not.toHaveBeenCalled();
    });
    it('warns when cursor is selected as primary', async () => {
        const prompts = makePrompts({
            selectAgents: vi.fn().mockResolvedValue(['cursor']),
            selectPrimary: vi.fn().mockResolvedValue('cursor'),
        });
        await initCommand({}, tmpDir, prompts);
        expect(stderrOutput).toContain('Cursor does not support headless subagent calls');
    });
    it('patches .gitignore when it exists', async () => {
        fs.writeFileSync(path.join(tmpDir, '.gitignore'), 'node_modules\n', 'utf-8');
        const prompts = makePrompts();
        await initCommand({}, tmpDir, prompts);
        const gitignore = fs.readFileSync(path.join(tmpDir, '.gitignore'), 'utf-8');
        expect(gitignore).toContain('.trem/state.json');
        expect(gitignore).toContain('.trem/context.md');
    });
    it('does not patch .gitignore when it does not exist', async () => {
        const prompts = makePrompts();
        await initCommand({}, tmpDir, prompts);
        expect(fs.existsSync(path.join(tmpDir, '.gitignore'))).toBe(false);
    });
    it('does not add duplicate entries to .gitignore on reinit', async () => {
        fs.writeFileSync(path.join(tmpDir, '.gitignore'), 'node_modules\n', 'utf-8');
        const prompts = makePrompts();
        await initCommand({}, tmpDir, prompts);
        await initCommand({ force: true }, tmpDir, makePrompts());
        const gitignore = fs.readFileSync(path.join(tmpDir, '.gitignore'), 'utf-8');
        const count = (gitignore.match(/\.trem\/state\.json/g) ?? []).length;
        expect(count).toBe(1);
    });
    it('uses project name from package.json', async () => {
        fs.writeFileSync(path.join(tmpDir, 'package.json'), JSON.stringify({ name: 'my-api', version: '1.0.0' }), 'utf-8');
        const prompts = makePrompts();
        await initCommand({}, tmpDir, prompts);
        const config = fs.readFileSync(path.join(tmpDir, '.trem', 'config.yaml'), 'utf-8');
        expect(config).toContain('name: "my-api"');
    });
    it('falls back to directory name when package.json has no name', async () => {
        const prompts = makePrompts();
        await initCommand({}, tmpDir, prompts);
        const config = fs.readFileSync(path.join(tmpDir, '.trem', 'config.yaml'), 'utf-8');
        expect(config).toContain(`name: "${path.basename(tmpDir)}"`);
    });
});
//# sourceMappingURL=init.test.js.map