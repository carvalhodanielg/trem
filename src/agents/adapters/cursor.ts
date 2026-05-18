import chalk from 'chalk'
import type { AgentAdapter } from './types.js'

export const cursorAdapter: AgentAdapter = {
  name: 'cursor',

  // Cursor has no headless CLI mode — it cannot run automated subagent calls
  async isAvailable(): Promise<boolean> {
    return false
  },

  async run(promptFile: string): Promise<string> {
    process.stderr.write(
      chalk.yellow('! Cursor does not support headless subagent calls.\n') +
      `  trem will generate prompt files you can paste into Cursor manually.\n` +
      `  Set agent.primary to codex or claude for automated subagent execution.\n` +
      `\n  Prompt file: ${promptFile}\n`,
    )
    return ''
  },
}
