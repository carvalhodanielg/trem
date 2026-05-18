import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'
import { readState, type AgentType } from '../state.js'
import { codexAdapter } from './adapters/codex.js'
import { claudeAdapter } from './adapters/claude.js'
import { cursorAdapter } from './adapters/cursor.js'
import type { AgentAdapter } from './adapters/types.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PKG_SKILLS_DIR = path.resolve(__dirname, '..', 'skills')

export type AdapterMap = Record<AgentType, AgentAdapter>

const defaultAdapters: AdapterMap = {
  codex: codexAdapter,
  claude: claudeAdapter,
  cursor: cursorAdapter,
}

export function loadSkill(projectDir: string, skillName: string): string {
  const local = path.join(projectDir, '.trem', 'skills', skillName)
  if (fs.existsSync(local)) {
    return fs.readFileSync(local, 'utf-8')
  }

  const bundled = path.join(PKG_SKILLS_DIR, 'common', skillName)
  if (fs.existsSync(bundled)) {
    return fs.readFileSync(bundled, 'utf-8')
  }

  throw new Error(`Skill not found: ${skillName}`)
}

export function buildPrompt(
  skill: string,
  context: string,
  artifact: string,
  instruction: string,
): string {
  return `SYSTEM: ${skill}\n\n---\n\nTASK:\n${context}\n${artifact}\n${instruction}`
}

export interface RunAgentOptions {
  projectDir: string
  skill: string
  artifact: string
  instruction: string
  outputFile?: string
}

export async function runAgent(
  opts: RunAgentOptions,
  adapters: AdapterMap = defaultAdapters,
): Promise<string> {
  const { projectDir, skill, artifact, instruction, outputFile } = opts

  const contextPath = path.join(projectDir, '.trem', 'context.md')
  const context = fs.existsSync(contextPath) ? fs.readFileSync(contextPath, 'utf-8') : ''

  const prompt = buildPrompt(skill, context, artifact, instruction)

  const tmpFile = path.join(os.tmpdir(), `trem-prompt-${Date.now()}.md`)
  fs.writeFileSync(tmpFile, prompt, 'utf-8')

  try {
    const state = readState(projectDir)
    const primary = state.primaryAgent ?? 'codex'
    const adapter = adapters[primary]
    return await adapter.run(tmpFile, outputFile)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    throw new Error(message)
  } finally {
    try { fs.unlinkSync(tmpFile) } catch { /* already gone */ }
  }
}
