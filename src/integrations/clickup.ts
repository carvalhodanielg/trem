import type { McpProvider, TremTask, PushResult } from './types.js'

export class ClickUpProvider implements McpProvider {
  name = 'clickup'

  async getProjectId(): Promise<string> {
    throw new Error('ClickUp MCP integration not implemented (v0.2)')
  }

  async pushTasks(_tasks: TremTask[]): Promise<PushResult[]> {
    throw new Error('ClickUp MCP integration not implemented (v0.2)')
  }
}
