import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
vi.mock('execa');
import { execa } from 'execa';
import { codexAdapter } from './codex.js';
const mockExeca = vi.mocked(execa);
function makeTmpPromptFile(content) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trem-codex-test-'));
    const file = path.join(dir, 'prompt.md');
    fs.writeFileSync(file, content, 'utf-8');
    return file;
}
describe('codexAdapter', () => {
    beforeEach(() => {
        vi.resetAllMocks();
    });
    describe('isAvailable()', () => {
        it('returns true when codex is on PATH', async () => {
            mockExeca.mockResolvedValueOnce({ stdout: '/usr/bin/codex' });
            expect(await codexAdapter.isAvailable()).toBe(true);
            expect(mockExeca).toHaveBeenCalledWith('which', ['codex']);
        });
        it('returns false when codex is not on PATH', async () => {
            mockExeca.mockRejectedValueOnce(new Error('not found'));
            expect(await codexAdapter.isAvailable()).toBe(false);
        });
    });
    describe('run()', () => {
        it('reads prompt file content and passes it as argument to codex', async () => {
            const promptFile = makeTmpPromptFile('my prompt content');
            mockExeca.mockResolvedValueOnce({ stdout: 'agent output' });
            await codexAdapter.run(promptFile);
            expect(mockExeca).toHaveBeenCalledWith('codex', ['--full-auto', '--quiet', 'my prompt content'], expect.objectContaining({ timeout: 5 * 60 * 1000 }));
        });
        it('returns stdout on success', async () => {
            const promptFile = makeTmpPromptFile('prompt');
            mockExeca.mockResolvedValueOnce({ stdout: 'generated spec content' });
            const result = await codexAdapter.run(promptFile);
            expect(result).toBe('generated spec content');
        });
        it('throws with codex adapter failed prefix on execa error', async () => {
            const promptFile = makeTmpPromptFile('prompt');
            mockExeca.mockRejectedValueOnce(new Error('exit code 1'));
            await expect(codexAdapter.run(promptFile)).rejects.toThrow('codex adapter failed: exit code 1');
        });
    });
});
//# sourceMappingURL=codex.test.js.map