export interface DetectedStack {
    name: string;
    runtime: string;
    language: string;
    framework: string | null;
    testRunner: string | null;
    linter: string | null;
    packageManager: string;
    conventions: string[];
}
export declare function detectStack(projectDir: string): DetectedStack;
export declare function buildDirectoryTree(projectDir: string, maxLines?: number): string;
export declare function generateContextMarkdown(projectDir: string): string;
export declare function writeContext(projectDir: string): void;
//# sourceMappingURL=context-scanner.d.ts.map