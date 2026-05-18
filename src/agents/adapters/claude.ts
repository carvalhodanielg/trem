import { execa } from 'execa'
import type { AgentAdapter } from './types.js'

const TIMEOUT_MS = 5 * 60 * 1000

export const claudeAdapter: AgentAdapter = {
  name: 'claude',

  async isAvailable(): Promise<boolean> {
    try {
      await execa('which', ['claude'])
      return true
    } catch {
      return false
    }
  },

  async run(promptFile: string): Promise<string> {
    try {
      const result = await execa('claude', ['--print', promptFile], {
        timeout: TIMEOUT_MS,
      })
      return result.stdout
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      throw new Error(`claude adapter failed: ${message}`)
    }
  },
}
