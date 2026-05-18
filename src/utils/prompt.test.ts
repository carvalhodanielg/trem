import { describe, it, expect } from 'vitest'
import { loadEnquirerPrompt } from './prompt.js'

describe('loadEnquirerPrompt', () => {
  it('returns a callable function', async () => {
    const prompt = await loadEnquirerPrompt()
    expect(typeof prompt).toBe('function')
  })
})
