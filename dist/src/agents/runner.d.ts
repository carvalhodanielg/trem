import { type AgentType } from '../state.js';
import type { AgentAdapter } from './adapters/types.js';
export type AdapterMap = Record<AgentType, AgentAdapter>;
export declare function loadSkill(projectDir: string, skillName: string): string;
export declare function buildPrompt(skill: string, context: string, artifact: string, instruction: string): string;
export interface RunAgentOptions {
    projectDir: string;
    skill: string;
    artifact: string;
    instruction: string;
    outputFile?: string;
}
export declare function runAgent(opts: RunAgentOptions, adapters?: AdapterMap): Promise<string>;
//# sourceMappingURL=runner.d.ts.map