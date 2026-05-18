import { execa } from 'execa';
import fs from 'node:fs';
const TIMEOUT_MS = 5 * 60 * 1000;
export const codexAdapter = {
    name: 'codex',
    async isAvailable() {
        try {
            await execa('which', ['codex']);
            return true;
        }
        catch {
            return false;
        }
    },
    async run(promptFile) {
        const prompt = fs.readFileSync(promptFile, 'utf-8');
        try {
            const result = await execa('codex', ['--full-auto', '--quiet', prompt], {
                timeout: TIMEOUT_MS,
            });
            return result.stdout;
        }
        catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            throw new Error(`codex adapter failed: ${message}`);
        }
    },
};
//# sourceMappingURL=codex.js.map