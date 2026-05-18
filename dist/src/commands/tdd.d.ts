export interface TddOptions {
    mode?: string;
}
export interface TddPrompts {
    askMode(): Promise<'unified' | 'tasks'>;
    gateChoice(): Promise<'approve' | 'edit' | 'abort'>;
    askMcpPush(): Promise<'push' | 'skip'>;
}
export declare function tddCommand(opts: TddOptions, projectDir?: string, prompts?: TddPrompts): Promise<void>;
//# sourceMappingURL=tdd.d.ts.map