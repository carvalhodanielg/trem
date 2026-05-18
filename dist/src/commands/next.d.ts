export interface NextPrompts {
    chooseBranch(): Promise<'tdd' | 'arch'>;
}
export declare function nextCommand(projectDir?: string, prompts?: NextPrompts): Promise<void>;
//# sourceMappingURL=next.d.ts.map