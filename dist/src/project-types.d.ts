import type { ProjectType } from './state.js';
export interface SkillEntry {
    name: string;
    source: string;
}
export interface ProjectTypeDefinition {
    key: ProjectType;
    displayName: string;
    skills: SkillEntry[];
    agentTemplate: string;
    cursorTemplate: string;
}
export declare function getProjectType(type: ProjectType): ProjectTypeDefinition;
//# sourceMappingURL=project-types.d.ts.map