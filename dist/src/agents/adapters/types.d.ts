export interface AgentAdapter {
    name: string;
    run(promptFile: string, outputFile?: string): Promise<string>;
    isAvailable(): Promise<boolean>;
}
//# sourceMappingURL=types.d.ts.map