import { describe, it, expect } from 'vitest'
import { ClickUpProvider } from './clickup.js'
import { LinearProvider } from './linear.js'
import { JiraProvider } from './jira.js'
import type { McpProvider, TremTask } from './types.js'

const sampleTask: TremTask = {
  id: 'T-001',
  title: 'Sample task',
  description: 'Do something',
  files: ['src/foo.ts'],
  acceptance: ['foo works'],
  complexity: 'S',
  dependencies: [],
  feature: 'add-auth',
}

describe('McpProvider stubs', () => {
  const providers: McpProvider[] = [
    new ClickUpProvider(),
    new LinearProvider(),
    new JiraProvider(),
  ]

  for (const provider of providers) {
    describe(provider.name, () => {
      it('implements McpProvider interface', () => {
        expect(typeof provider.name).toBe('string')
        expect(typeof provider.pushTasks).toBe('function')
        expect(typeof provider.getProjectId).toBe('function')
      })

      it('pushTasks throws not-implemented', async () => {
        await expect(provider.pushTasks([sampleTask])).rejects.toThrow('not implemented')
      })

      it('getProjectId throws not-implemented', async () => {
        await expect(provider.getProjectId()).rejects.toThrow('not implemented')
      })
    })
  }
})

describe('TremTask shape', () => {
  it('accepts all valid complexity values', () => {
    const complexities: TremTask['complexity'][] = ['S', 'M', 'L']
    for (const complexity of complexities) {
      const task: TremTask = { ...sampleTask, complexity }
      expect(task.complexity).toBe(complexity)
    }
  })

  it('phase field is optional', () => {
    const withPhase: TremTask = { ...sampleTask, phase: 'arch' }
    const withoutPhase: TremTask = { ...sampleTask }
    expect(withPhase.phase).toBe('arch')
    expect(withoutPhase.phase).toBeUndefined()
  })
})
