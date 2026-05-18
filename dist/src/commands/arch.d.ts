export interface ArchOptions {
    spec?: string;
}
export interface ArchPrompts {
    gateChoice(): Promise<'approve' | 'edit' | 'abort'>;
}
export declare function archCommand(opts: ArchOptions, projectDir?: string, prompts?: ArchPrompts): Promise<void>;
//# sourceMappingURL=arch.d.ts.map