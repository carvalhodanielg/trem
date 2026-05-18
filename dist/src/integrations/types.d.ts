export interface TremTask {
    id: string;
    title: string;
    description: string;
    files: string[];
    acceptance: string[];
    complexity: 'S' | 'M' | 'L';
    dependencies: string[];
    feature: string;
    phase?: string;
}
export interface PushResult {
    taskId: string;
    tremId: string;
    url: string;
}
export interface McpProvider {
    name: string;
    pushTasks(tasks: TremTask[]): Promise<PushResult[]>;
    getProjectId(): Promise<string>;
}
//# sourceMappingURL=types.d.ts.map