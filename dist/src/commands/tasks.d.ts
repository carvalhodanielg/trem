export interface TasksOptions {
    _unused?: never;
}
export interface TasksPrompts {
    gateChoice(): Promise<'approve' | 'edit' | 'abort'>;
    askMcpPush(): Promise<'push' | 'skip'>;
}
export declare function tasksCommand(opts: TasksOptions, projectDir?: string, prompts?: TasksPrompts): Promise<void>;
//# sourceMappingURL=tasks.d.ts.map