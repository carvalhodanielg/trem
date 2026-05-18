import type { McpProvider, TremTask, PushResult } from './types.js';
export declare class LinearProvider implements McpProvider {
    name: string;
    getProjectId(): Promise<string>;
    pushTasks(_tasks: TremTask[]): Promise<PushResult[]>;
}
//# sourceMappingURL=linear.d.ts.map