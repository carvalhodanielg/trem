import { z } from 'zod';
export declare const GateStatus: z.ZodEnum<["pending", "approved", "skipped"]>;
export type GateStatus = z.infer<typeof GateStatus>;
export declare const Phase: z.ZodEnum<["init", "spec", "tdd_or_arch", "tdd", "arch", "tasks", "execution", "review", "done"]>;
export type Phase = z.infer<typeof Phase>;
export declare const AgentType: z.ZodEnum<["codex", "claude", "cursor"]>;
export type AgentType = z.infer<typeof AgentType>;
export declare const ProjectType: z.ZodEnum<["frontend", "backend", "fullstack", "lib", "cli"]>;
export type ProjectType = z.infer<typeof ProjectType>;
export declare const StateSchema: z.ZodObject<{
    phase: z.ZodDefault<z.ZodEnum<["init", "spec", "tdd_or_arch", "tdd", "arch", "tasks", "execution", "review", "done"]>>;
    feature: z.ZodOptional<z.ZodString>;
    path: z.ZodOptional<z.ZodString>;
    agents: z.ZodDefault<z.ZodArray<z.ZodEnum<["codex", "claude", "cursor"]>, "many">>;
    primaryAgent: z.ZodOptional<z.ZodEnum<["codex", "claude", "cursor"]>>;
    projectType: z.ZodOptional<z.ZodEnum<["frontend", "backend", "fullstack", "lib", "cli"]>>;
    tddFile: z.ZodOptional<z.ZodString>;
    archFile: z.ZodOptional<z.ZodString>;
    gates: z.ZodDefault<z.ZodObject<{
        spec: z.ZodDefault<z.ZodEnum<["pending", "approved", "skipped"]>>;
        tdd: z.ZodDefault<z.ZodEnum<["pending", "approved", "skipped"]>>;
        arch: z.ZodDefault<z.ZodEnum<["pending", "approved", "skipped"]>>;
        tasks: z.ZodDefault<z.ZodEnum<["pending", "approved", "skipped"]>>;
        review: z.ZodDefault<z.ZodEnum<["pending", "approved", "skipped"]>>;
    }, "strip", z.ZodTypeAny, {
        spec: "pending" | "approved" | "skipped";
        tdd: "pending" | "approved" | "skipped";
        arch: "pending" | "approved" | "skipped";
        tasks: "pending" | "approved" | "skipped";
        review: "pending" | "approved" | "skipped";
    }, {
        spec?: "pending" | "approved" | "skipped" | undefined;
        tdd?: "pending" | "approved" | "skipped" | undefined;
        arch?: "pending" | "approved" | "skipped" | undefined;
        tasks?: "pending" | "approved" | "skipped" | undefined;
        review?: "pending" | "approved" | "skipped" | undefined;
    }>>;
}, "strip", z.ZodTypeAny, {
    phase: "init" | "spec" | "tdd_or_arch" | "tdd" | "arch" | "tasks" | "execution" | "review" | "done";
    agents: ("codex" | "claude" | "cursor")[];
    gates: {
        spec: "pending" | "approved" | "skipped";
        tdd: "pending" | "approved" | "skipped";
        arch: "pending" | "approved" | "skipped";
        tasks: "pending" | "approved" | "skipped";
        review: "pending" | "approved" | "skipped";
    };
    path?: string | undefined;
    feature?: string | undefined;
    primaryAgent?: "codex" | "claude" | "cursor" | undefined;
    projectType?: "frontend" | "backend" | "fullstack" | "lib" | "cli" | undefined;
    tddFile?: string | undefined;
    archFile?: string | undefined;
}, {
    path?: string | undefined;
    phase?: "init" | "spec" | "tdd_or_arch" | "tdd" | "arch" | "tasks" | "execution" | "review" | "done" | undefined;
    feature?: string | undefined;
    agents?: ("codex" | "claude" | "cursor")[] | undefined;
    primaryAgent?: "codex" | "claude" | "cursor" | undefined;
    projectType?: "frontend" | "backend" | "fullstack" | "lib" | "cli" | undefined;
    tddFile?: string | undefined;
    archFile?: string | undefined;
    gates?: {
        spec?: "pending" | "approved" | "skipped" | undefined;
        tdd?: "pending" | "approved" | "skipped" | undefined;
        arch?: "pending" | "approved" | "skipped" | undefined;
        tasks?: "pending" | "approved" | "skipped" | undefined;
        review?: "pending" | "approved" | "skipped" | undefined;
    } | undefined;
}>;
export type TremState = z.infer<typeof StateSchema>;
export declare function readState(projectDir: string): TremState;
export declare function writeState(projectDir: string, state: TremState): void;
//# sourceMappingURL=state.d.ts.map