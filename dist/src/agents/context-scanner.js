import fs from 'node:fs';
import path from 'node:path';
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', '.next', 'build', 'coverage', 'out']);
function readPackageJson(projectDir) {
    const pkgPath = path.join(projectDir, 'package.json');
    if (!fs.existsSync(pkgPath))
        return {};
    try {
        return JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
    }
    catch {
        return {};
    }
}
function allDeps(pkg) {
    const deps = new Set();
    for (const key of ['dependencies', 'devDependencies', 'peerDependencies']) {
        const section = pkg[key];
        if (section && typeof section === 'object') {
            for (const dep of Object.keys(section)) {
                deps.add(dep);
            }
        }
    }
    return deps;
}
export function detectStack(projectDir) {
    const pkg = readPackageJson(projectDir);
    const deps = allDeps(pkg);
    const name = typeof pkg.name === 'string' ? pkg.name : path.basename(projectDir);
    const language = deps.has('typescript') || fs.existsSync(path.join(projectDir, 'tsconfig.json'))
        ? 'TypeScript'
        : 'JavaScript';
    let framework = null;
    if (deps.has('next'))
        framework = 'Next.js';
    else if (deps.has('nuxt'))
        framework = 'Nuxt';
    else if (deps.has('react'))
        framework = 'React';
    else if (deps.has('vue'))
        framework = 'Vue';
    else if (deps.has('fastify'))
        framework = 'Fastify';
    else if (deps.has('hono'))
        framework = 'Hono';
    else if (deps.has('express'))
        framework = 'Express';
    else if (deps.has('koa'))
        framework = 'Koa';
    let testRunner = null;
    if (deps.has('vitest'))
        testRunner = 'vitest';
    else if (deps.has('jest'))
        testRunner = 'jest';
    else if (deps.has('mocha'))
        testRunner = 'mocha';
    else if (deps.has('ava'))
        testRunner = 'ava';
    let linter = null;
    if (deps.has('@biomejs/biome') || deps.has('biome'))
        linter = 'biome';
    else if (deps.has('eslint'))
        linter = 'eslint';
    let packageManager = 'npm';
    if (fs.existsSync(path.join(projectDir, 'pnpm-lock.yaml')))
        packageManager = 'pnpm';
    else if (fs.existsSync(path.join(projectDir, 'yarn.lock')))
        packageManager = 'yarn';
    else if (fs.existsSync(path.join(projectDir, 'bun.lockb')))
        packageManager = 'bun';
    const conventions = [];
    if (deps.has('zod'))
        conventions.push('Zod');
    if (deps.has('@prisma/client') || deps.has('prisma'))
        conventions.push('Prisma');
    if (deps.has('drizzle-orm'))
        conventions.push('Drizzle');
    if (deps.has('tailwindcss'))
        conventions.push('Tailwind');
    if (deps.has('@trpc/server') || deps.has('@trpc/client'))
        conventions.push('tRPC');
    if (deps.has('@tanstack/react-query') || deps.has('@tanstack/query-core'))
        conventions.push('TanStack Query');
    return { name, runtime: 'Node.js', language, framework, testRunner, linter, packageManager, conventions };
}
function buildTree(dir, prefix, lines, maxLines) {
    if (lines.length >= maxLines)
        return;
    let entries;
    try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
    }
    catch {
        return;
    }
    const visible = entries
        .filter(e => !SKIP_DIRS.has(e.name))
        .sort((a, b) => {
        if (a.isDirectory() && !b.isDirectory())
            return -1;
        if (!a.isDirectory() && b.isDirectory())
            return 1;
        return a.name.localeCompare(b.name);
    });
    for (let i = 0; i < visible.length; i++) {
        if (lines.length >= maxLines)
            break;
        const entry = visible[i];
        const isLast = i === visible.length - 1;
        lines.push(`${prefix}${isLast ? '└── ' : '├── '}${entry.name}`);
        if (entry.isDirectory()) {
            buildTree(path.join(dir, entry.name), prefix + (isLast ? '    ' : '│   '), lines, maxLines);
        }
    }
}
export function buildDirectoryTree(projectDir, maxLines = 60) {
    const lines = [path.basename(projectDir)];
    buildTree(projectDir, '', lines, maxLines);
    if (lines.length >= maxLines) {
        lines.push('... (truncated)');
    }
    return lines.join('\n');
}
export function generateContextMarkdown(projectDir) {
    const stack = detectStack(projectDir);
    const tree = buildDirectoryTree(projectDir);
    const lines = [
        `# Project context: ${stack.name}`,
        '',
        '## Stack',
        `- **Runtime**: ${stack.runtime}`,
        `- **Language**: ${stack.language}`,
        `- **Framework**: ${stack.framework ?? 'none'}`,
        `- **Test runner**: ${stack.testRunner ?? 'none detected'}`,
        `- **Linter**: ${stack.linter ?? 'none detected'}`,
        `- **Package manager**: ${stack.packageManager}`,
    ];
    if (stack.conventions.length > 0) {
        lines.push(`- **Conventions**: ${stack.conventions.join(', ')}`);
    }
    lines.push('', '## Directory structure', '', '```', tree, '```');
    return lines.join('\n');
}
export function writeContext(projectDir) {
    const content = generateContextMarkdown(projectDir);
    const contextPath = path.join(projectDir, '.trem', 'context.md');
    fs.mkdirSync(path.dirname(contextPath), { recursive: true });
    fs.writeFileSync(contextPath, content, 'utf-8');
}
//# sourceMappingURL=context-scanner.js.map