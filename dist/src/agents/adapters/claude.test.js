import { describe, it, expect, vi, beforeEach } from 'vitest';
vi.mock('execa');
import { execa } from 'execa';
import { claudeAdapter } from './claude.js';
const mockExeca = vi.mocked(execa);
describe('claudeAdapter', () => {
    beforeEach(() => {
        vi.resetAllMocks();
    });
    describe('isAvailable()', () => {
        it('returns true when claude is on PATH', async () => {
            mockExeca.mockResolvedValueOnce({ stdout: '/usr/local/bin/claude' });
            expect(await claudeAdapter.isAvailable()).toBe(true);
            expect(mockExeca).toHaveBeenCalledWith('which', ['claude']);
        });
        it('returns false when claude is not on PATH', async () => {
            mockExeca.mockRejectedValueOnce(new Error('not found'));
            expect(await claudeAdapter.isAvailable()).toBe(false);
        });
    });
    describe('run()', () => {
        it('passes the prompt file path (not content) to claude --print', async () => {
            mockExeca.mockResolvedValueOnce({ stdout: 'agent output' });
            await claudeAdapter.run('/tmp/prompt.md');
            expect(mockExeca).toHaveBeenCalledWith('claude', ['--print', '/tmp/prompt.md'], expect.objectContaining({ timeout: 5 * 60 * 1000 }));
        });
        it('returns stdout on success', async () => {
            mockExeca.mockResolvedValueOnce({ stdout: 'architecture document' });
            const result = await claudeAdapter.run('/tmp/prompt.md');
            expect(result).toBe('architecture document');
        });
        it('throws with claude adapter failed prefix on execa error', async () => {
            mockExeca.mockRejectedValueOnce(new Error('timeout exceeded'));
            await expect(claudeAdapter.run('/tmp/prompt.md')).rejects.toThrow('claude adapter failed: timeout exceeded');
        });
    });
});
//# sourceMappingURL=claude.test.js.map