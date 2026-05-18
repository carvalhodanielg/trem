import chalk from 'chalk';
export const cursorAdapter = {
    name: 'cursor',
    // Cursor has no headless CLI mode — it cannot run automated subagent calls
    async isAvailable() {
        return false;
    },
    async run(promptFile) {
        process.stderr.write(chalk.yellow('! Cursor does not support headless subagent calls.\n') +
            `  trem will generate prompt files you can paste into Cursor manually.\n` +
            `  Set agent.primary to codex or claude for automated subagent execution.\n` +
            `\n  Prompt file: ${promptFile}\n`);
        return '';
    },
};
//# sourceMappingURL=cursor.js.map