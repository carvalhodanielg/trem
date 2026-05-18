export interface ReviewOptions {
    only?: string;
}
export interface ReviewPrompts {
    gateChoice(): Promise<'approve' | 'changes'>;
}
export declare function reviewCommand(opts: ReviewOptions, projectDir?: string, prompts?: ReviewPrompts): Promise<void>;
//# sourceMappingURL=review.d.ts.map