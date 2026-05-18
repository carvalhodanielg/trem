import { describe, it, expect } from 'vitest';
import { getProjectType } from './project-types.js';
describe('project-types', () => {
    describe('frontend', () => {
        it('returns correct skill names', () => {
            const def = getProjectType('frontend');
            const names = def.skills.map(s => s.name);
            expect(names).toContain('spec.md');
            expect(names).toContain('arch.md');
            expect(names).toContain('tdd.md');
            expect(names).toContain('review.md');
            expect(names).toContain('security.md');
            expect(names).toContain('tasks.md');
            expect(names).toContain('ui-patterns.md');
            expect(names).toContain('accessibility.md');
        });
        it('uses type-specific overrides for spec and tdd', () => {
            const def = getProjectType('frontend');
            const spec = def.skills.find(s => s.name === 'spec.md');
            const tdd = def.skills.find(s => s.name === 'tdd.md');
            expect(spec?.source).toBe('frontend/spec.md');
            expect(tdd?.source).toBe('frontend/tdd.md');
        });
        it('uses common source for shared skills', () => {
            const def = getProjectType('frontend');
            const arch = def.skills.find(s => s.name === 'arch.md');
            expect(arch?.source).toBe('common/arch.md');
        });
        it('has correct templates', () => {
            const def = getProjectType('frontend');
            expect(def.agentTemplate).toBe('agents-frontend.md');
            expect(def.cursorTemplate).toBe('cursorrules-frontend');
        });
    });
    describe('backend', () => {
        it('returns correct skill names', () => {
            const def = getProjectType('backend');
            const names = def.skills.map(s => s.name);
            expect(names).toContain('api-design.md');
            expect(names).toContain('data-modeling.md');
        });
        it('uses type-specific overrides for spec and tdd', () => {
            const def = getProjectType('backend');
            const spec = def.skills.find(s => s.name === 'spec.md');
            const tdd = def.skills.find(s => s.name === 'tdd.md');
            expect(spec?.source).toBe('backend/spec.md');
            expect(tdd?.source).toBe('backend/tdd.md');
        });
        it('has correct templates', () => {
            const def = getProjectType('backend');
            expect(def.agentTemplate).toBe('agents-backend.md');
            expect(def.cursorTemplate).toBe('cursorrules-backend');
        });
    });
    describe('fullstack', () => {
        it('includes both frontend and backend type-specific skills', () => {
            const def = getProjectType('fullstack');
            const names = def.skills.map(s => s.name);
            expect(names).toContain('ui-patterns.md');
            expect(names).toContain('accessibility.md');
            expect(names).toContain('api-design.md');
            expect(names).toContain('data-modeling.md');
        });
        it('uses fullstack-specific spec override', () => {
            const def = getProjectType('fullstack');
            const spec = def.skills.find(s => s.name === 'spec.md');
            expect(spec?.source).toBe('fullstack/spec.md');
        });
        it('uses common tdd (no fullstack override)', () => {
            const def = getProjectType('fullstack');
            const tdd = def.skills.find(s => s.name === 'tdd.md');
            expect(tdd?.source).toBe('common/tdd.md');
        });
        it('sources frontend skills from frontend directory', () => {
            const def = getProjectType('fullstack');
            const uiPatterns = def.skills.find(s => s.name === 'ui-patterns.md');
            expect(uiPatterns?.source).toBe('frontend/ui-patterns.md');
        });
    });
    describe('lib', () => {
        it('returns correct type-specific skills', () => {
            const def = getProjectType('lib');
            const names = def.skills.map(s => s.name);
            expect(names).toContain('public-api.md');
            expect(names).toContain('versioning.md');
        });
        it('uses common sources for all base skills', () => {
            const def = getProjectType('lib');
            const spec = def.skills.find(s => s.name === 'spec.md');
            const tdd = def.skills.find(s => s.name === 'tdd.md');
            expect(spec?.source).toBe('common/spec.md');
            expect(tdd?.source).toBe('common/tdd.md');
        });
        it('has correct templates', () => {
            const def = getProjectType('lib');
            expect(def.agentTemplate).toBe('agents-lib.md');
            expect(def.cursorTemplate).toBe('cursorrules-lib');
        });
    });
    describe('cli', () => {
        it('returns correct type-specific skills', () => {
            const def = getProjectType('cli');
            const names = def.skills.map(s => s.name);
            expect(names).toContain('cli-ux.md');
        });
        it('uses common sources for all base skills', () => {
            const def = getProjectType('cli');
            const spec = def.skills.find(s => s.name === 'spec.md');
            expect(spec?.source).toBe('common/spec.md');
        });
        it('has correct templates', () => {
            const def = getProjectType('cli');
            expect(def.agentTemplate).toBe('agents-cli.md');
            expect(def.cursorTemplate).toBe('cursorrules-cli');
        });
    });
    it('throws for unknown project type', () => {
        // @ts-expect-error — testing runtime safety with an invalid type
        expect(() => getProjectType('unknown')).toThrow('Unknown project type: unknown');
    });
});
//# sourceMappingURL=project-types.test.js.map