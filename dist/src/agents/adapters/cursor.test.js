import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cursorAdapter } from './cursor.js';
describe('cursorAdapter', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });
    describe('isAvailable()', () => {
        it('always returns false — Cursor has no headless CLI mode', async () => {
            expect(await cursorAdapter.isAvailable()).toBe(false);
        });
    });
    describe('run()', () => {
        it('writes the warning to stderr', async () => {
            const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
            await cursorAdapter.run('/tmp/my-prompt.md');
            expect(stderrSpy).toHaveBeenCalledOnce();
            const output = stderrSpy.mock.calls[0][0];
            expect(output).toContain('Cursor does not support headless subagent calls');
            expect(output).toContain('Set agent.primary to codex or claude');
        });
        it('includes the prompt file path in the stderr output', async () => {
            const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
            await cursorAdapter.run('/tmp/my-prompt.md');
            const output = stderrSpy.mock.calls[0][0];
            expect(output).toContain('/tmp/my-prompt.md');
        });
        it('returns an empty string', async () => {
            vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
            const result = await cursorAdapter.run('/tmp/prompt.md');
            expect(result).toBe('');
        });
    });
});
//# sourceMappingURL=cursor.test.js.map