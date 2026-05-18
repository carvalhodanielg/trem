import type { McpProvider, TremTask, PushResult } from './types.js';
export declare class JiraProvider implements McpProvider {
    name: string;
    getProjectId(): Promise<string>;
    pushTasks(_tasks: TremTask[]): Promise<PushResult[]>;
}
//# sourceMappingURL=jira.d.ts.map