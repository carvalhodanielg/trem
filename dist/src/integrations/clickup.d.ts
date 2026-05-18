import type { McpProvider, TremTask, PushResult } from './types.js';
export declare class ClickUpProvider implements McpProvider {
    name: string;
    getProjectId(): Promise<string>;
    pushTasks(_tasks: TremTask[]): Promise<PushResult[]>;
}
//# sourceMappingURL=clickup.d.ts.map