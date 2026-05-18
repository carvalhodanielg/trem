import type { McpProvider, TremTask, PushResult } from './types.js'

export class JiraProvider implements McpProvider {
  name = 'jira'

  async getProjectId(): Promise<string> {
    throw new Error('Jira MCP integration not implemented (v0.2)')
  }

  async pushTasks(_tasks: TremTask[]): Promise<PushResult[]> {
    throw new Error('Jira MCP integration not implemented (v0.2)')
  }
}
