import { type AgentType, type ProjectType } from '../state.js';
export interface InitOptions {
    type?: string;
    agents?: string;
    force?: boolean;
}
export interface InitPrompts {
    selectAgents(): Promise<AgentType[]>;
    selectPrimary(agents: AgentType[]): Promise<AgentType>;
    selectType(): Promise<ProjectType>;
    confirm(message: string): Promise<boolean>;
}
export declare function initCommand(opts: InitOptions, projectDir?: string, prompts?: InitPrompts): Promise<void>;
//# sourceMappingURL=init.d.ts.map