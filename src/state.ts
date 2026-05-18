import { z } from 'zod'
import fs from 'node:fs'
import path from 'node:path'

const STATE_FILE = '.trem/state.json'

export const GateStatus = z.enum(['pending', 'approved', 'skipped'])
export type GateStatus = z.infer<typeof GateStatus>

export const Phase = z.enum([
  'init', 'spec', 'tdd_or_arch', 'tdd', 'arch', 'tasks', 'execution', 'review', 'done',
])
export type Phase = z.infer<typeof Phase>

export const AgentType = z.enum(['codex', 'claude', 'cursor'])
export type AgentType = z.infer<typeof AgentType>

export const ProjectType = z.enum(['frontend', 'backend', 'fullstack', 'lib', 'cli'])
export type ProjectType = z.infer<typeof ProjectType>

const GatesSchema = z.object({
  spec: GateStatus.default('pending'),
  tdd: GateStatus.default('pending'),
  arch: GateStatus.default('pending'),
  tasks: GateStatus.default('pending'),
  review: GateStatus.default('pending'),
})

export const StateSchema = z.object({
  phase: Phase.default('init'),
  feature: z.string().optional(),
  path: z.string().optional(),
  agents: z.array(AgentType).default([]),
  primaryAgent: AgentType.optional(),
  projectType: ProjectType.optional(),
  tddFile: z.string().optional(),
  archFile: z.string().optional(),
  gates: GatesSchema.default({}),
})

export type TremState = z.infer<typeof StateSchema>

export function readState(projectDir: string): TremState {
  const filePath = path.join(projectDir, STATE_FILE)

  if (!fs.existsSync(filePath)) {
    return StateSchema.parse({})
  }

  let raw: unknown
  try {
    raw = JSON.parse(fs.readFileSync(filePath, 'utf-8'))
  } catch {
    throw new Error(`Failed to parse ${filePath}: corrupted JSON`)
  }

  return StateSchema.parse(raw)
}

export function writeState(projectDir: string, state: TremState): void {
  const filePath = path.join(projectDir, STATE_FILE)
  const dir = path.dirname(filePath)

  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }

  fs.writeFileSync(filePath, JSON.stringify(state, null, 2), 'utf-8')
}
