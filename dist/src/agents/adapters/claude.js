import { execa } from 'execa';
const TIMEOUT_MS = 5 * 60 * 1000;
export const claudeAdapter = {
    name: 'claude',
    async isAvailable() {
        try {
            await execa('which', ['claude']);
            return true;
        }
        catch {
            return false;
        }
    },
    async run(promptFile) {
        try {
            const result = await execa('claude', ['--print', promptFile], {
                timeout: TIMEOUT_MS,
            });
            return result.stdout;
        }
        catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            throw new Error(`claude adapter failed: ${message}`);
        }
    },
};
//# sourceMappingURL=claude.js.map