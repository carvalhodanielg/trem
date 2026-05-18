export interface SpecOptions {
    file?: string;
}
export interface SpecPrompts {
    askIdea(): Promise<string>;
    gateChoice(): Promise<'tdd' | 'arch' | 'stop' | 'edit' | 'abort'>;
}
export declare function specCommand(idea: string | undefined, opts: SpecOptions, projectDir?: string, prompts?: SpecPrompts): Promise<void>;
//# sourceMappingURL=spec.d.ts.map