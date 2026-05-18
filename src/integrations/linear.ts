import type { McpProvider, TremTask, PushResult } from './types.js'

export class LinearProvider implements McpProvider {
  name = 'linear'

  async getProjectId(): Promise<string> {
    throw new Error('Linear MCP integration not implemented (v0.2)')
  }

  async pushTasks(_tasks: TremTask[]): Promise<PushResult[]> {
    throw new Error('Linear MCP integration not implemented (v0.2)')
  }
}
