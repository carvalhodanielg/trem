const COMMON = (name) => ({ name: `${name}.md`, source: `common/${name}.md` });
const PROJECT_TYPES = {
    frontend: {
        key: 'frontend',
        displayName: 'Frontend (React / Next.js / Vue)',
        skills: [
            { name: 'spec.md', source: 'frontend/spec.md' },
            COMMON('arch'),
            { name: 'tdd.md', source: 'frontend/tdd.md' },
            COMMON('review'),
            COMMON('security'),
            COMMON('tasks'),
            { name: 'ui-patterns.md', source: 'frontend/ui-patterns.md' },
            { name: 'accessibility.md', source: 'frontend/accessibility.md' },
        ],
        agentTemplate: 'agents-frontend.md',
        cursorTemplate: 'cursorrules-frontend',
    },
    backend: {
        key: 'backend',
        displayName: 'Backend (API / services)',
        skills: [
            { name: 'spec.md', source: 'backend/spec.md' },
            COMMON('arch'),
            { name: 'tdd.md', source: 'backend/tdd.md' },
            COMMON('review'),
            COMMON('security'),
            COMMON('tasks'),
            { name: 'api-design.md', source: 'backend/api-design.md' },
            { name: 'data-modeling.md', source: 'backend/data-modeling.md' },
        ],
        agentTemplate: 'agents-backend.md',
        cursorTemplate: 'cursorrules-backend',
    },
    fullstack: {
        key: 'fullstack',
        displayName: 'Fullstack (frontend + backend in one repo)',
        skills: [
            { name: 'spec.md', source: 'fullstack/spec.md' },
            COMMON('arch'),
            COMMON('tdd'),
            COMMON('review'),
            COMMON('security'),
            COMMON('tasks'),
            { name: 'ui-patterns.md', source: 'frontend/ui-patterns.md' },
            { name: 'accessibility.md', source: 'frontend/accessibility.md' },
            { name: 'api-design.md', source: 'backend/api-design.md' },
            { name: 'data-modeling.md', source: 'backend/data-modeling.md' },
        ],
        agentTemplate: 'agents-fullstack.md',
        cursorTemplate: 'cursorrules-fullstack',
    },
    lib: {
        key: 'lib',
        displayName: 'Library / SDK / package',
        skills: [
            COMMON('spec'),
            COMMON('arch'),
            COMMON('tdd'),
            COMMON('review'),
            COMMON('security'),
            COMMON('tasks'),
            { name: 'public-api.md', source: 'lib/public-api.md' },
            { name: 'versioning.md', source: 'lib/versioning.md' },
        ],
        agentTemplate: 'agents-lib.md',
        cursorTemplate: 'cursorrules-lib',
    },
    cli: {
        key: 'cli',
        displayName: 'CLI tool',
        skills: [
            COMMON('spec'),
            COMMON('arch'),
            COMMON('tdd'),
            COMMON('review'),
            COMMON('security'),
            COMMON('tasks'),
            { name: 'cli-ux.md', source: 'cli/cli-ux.md' },
        ],
        agentTemplate: 'agents-cli.md',
        cursorTemplate: 'cursorrules-cli',
    },
};
export function getProjectType(type) {
    const def = PROJECT_TYPES[type];
    if (!def) {
        throw new Error(`Unknown project type: ${type}`);
    }
    return def;
}
//# sourceMappingURL=project-types.js.map