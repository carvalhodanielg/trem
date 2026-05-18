import { describe, it, expect } from 'vitest';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { detectStack, buildDirectoryTree, writeContext } from './context-scanner.js';
function tmpDir(suffix) {
    const dir = path.join(os.tmpdir(), `trem-scanner-${suffix}-${Date.now()}`);
    fs.mkdirSync(dir, { recursive: true });
    return dir;
}
function writePkg(dir, pkg) {
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify(pkg));
}
describe('context-scanner', () => {
    describe('detectStack', () => {
        it('detects typescript from devDependencies', () => {
            const dir = tmpDir('ts-dev');
            writePkg(dir, { name: 'my-app', devDependencies: { typescript: '^5.0.0' } });
            const stack = detectStack(dir);
            expect(stack.language).toBe('TypeScript');
            expect(stack.name).toBe('my-app');
        });
        it('detects typescript from tsconfig.json presence', () => {
            const dir = tmpDir('tsconfig');
            writePkg(dir, { name: 'app' });
            fs.writeFileSync(path.join(dir, 'tsconfig.json'), '{}');
            const stack = detectStack(dir);
            expect(stack.language).toBe('TypeScript');
        });
        it('falls back to JavaScript when no typescript indicators', () => {
            const dir = tmpDir('js');
            writePkg(dir, { name: 'plain-js' });
            const stack = detectStack(dir);
            expect(stack.language).toBe('JavaScript');
        });
        it('falls back to directory name when no package.json', () => {
            const dir = tmpDir('no-pkg');
            const stack = detectStack(dir);
            expect(stack.name).toBe(path.basename(dir));
            expect(stack.runtime).toBe('Node.js');
        });
        it('detects Next.js framework (takes priority over React)', () => {
            const dir = tmpDir('next');
            writePkg(dir, { name: 'app', dependencies: { next: '^14.0.0', react: '^18.0.0' } });
            const stack = detectStack(dir);
            expect(stack.framework).toBe('Next.js');
        });
        it('detects React framework', () => {
            const dir = tmpDir('react');
            writePkg(dir, { name: 'app', dependencies: { react: '^18.0.0' } });
            const stack = detectStack(dir);
            expect(stack.framework).toBe('React');
        });
        it('detects Express framework', () => {
            const dir = tmpDir('express');
            writePkg(dir, { name: 'api', dependencies: { express: '^4.18.0' } });
            const stack = detectStack(dir);
            expect(stack.framework).toBe('Express');
        });
        it('detects Fastify framework', () => {
            const dir = tmpDir('fastify');
            writePkg(dir, { name: 'api', dependencies: { fastify: '^4.0.0' } });
            const stack = detectStack(dir);
            expect(stack.framework).toBe('Fastify');
        });
        it('returns null framework when no known framework is found', () => {
            const dir = tmpDir('no-fw');
            writePkg(dir, { name: 'lib' });
            const stack = detectStack(dir);
            expect(stack.framework).toBeNull();
        });
        it('detects vitest test runner', () => {
            const dir = tmpDir('vitest');
            writePkg(dir, { name: 'app', devDependencies: { vitest: '^1.0.0' } });
            const stack = detectStack(dir);
            expect(stack.testRunner).toBe('vitest');
        });
        it('detects jest test runner', () => {
            const dir = tmpDir('jest');
            writePkg(dir, { name: 'app', devDependencies: { jest: '^29.0.0' } });
            const stack = detectStack(dir);
            expect(stack.testRunner).toBe('jest');
        });
        it('detects eslint linter', () => {
            const dir = tmpDir('eslint');
            writePkg(dir, { name: 'app', devDependencies: { eslint: '^8.0.0' } });
            const stack = detectStack(dir);
            expect(stack.linter).toBe('eslint');
        });
        it('detects biome linter (package name @biomejs/biome)', () => {
            const dir = tmpDir('biome');
            writePkg(dir, { name: 'app', devDependencies: { '@biomejs/biome': '^1.0.0' } });
            const stack = detectStack(dir);
            expect(stack.linter).toBe('biome');
        });
        it('defaults to npm when no lockfile is present', () => {
            const dir = tmpDir('npm');
            writePkg(dir, { name: 'app' });
            const stack = detectStack(dir);
            expect(stack.packageManager).toBe('npm');
        });
        it('detects pnpm from pnpm-lock.yaml', () => {
            const dir = tmpDir('pnpm');
            writePkg(dir, { name: 'app' });
            fs.writeFileSync(path.join(dir, 'pnpm-lock.yaml'), '');
            const stack = detectStack(dir);
            expect(stack.packageManager).toBe('pnpm');
        });
        it('detects yarn from yarn.lock', () => {
            const dir = tmpDir('yarn');
            writePkg(dir, { name: 'app' });
            fs.writeFileSync(path.join(dir, 'yarn.lock'), '');
            const stack = detectStack(dir);
            expect(stack.packageManager).toBe('yarn');
        });
        it('detects Zod and Prisma conventions', () => {
            const dir = tmpDir('conventions');
            writePkg(dir, { name: 'app', dependencies: { zod: '^3.0.0', '@prisma/client': '^5.0.0' } });
            const stack = detectStack(dir);
            expect(stack.conventions).toContain('Zod');
            expect(stack.conventions).toContain('Prisma');
        });
        it('detects Drizzle and Tailwind conventions', () => {
            const dir = tmpDir('drizzle-tail');
            writePkg(dir, { name: 'app', dependencies: { 'drizzle-orm': '^0.30.0', tailwindcss: '^3.0.0' } });
            const stack = detectStack(dir);
            expect(stack.conventions).toContain('Drizzle');
            expect(stack.conventions).toContain('Tailwind');
        });
        it('returns empty conventions when none detected', () => {
            const dir = tmpDir('no-conv');
            writePkg(dir, { name: 'app' });
            const stack = detectStack(dir);
            expect(stack.conventions).toEqual([]);
        });
    });
    describe('buildDirectoryTree', () => {
        it('includes the project dir name as root', () => {
            const dir = tmpDir('tree-root');
            fs.writeFileSync(path.join(dir, 'index.ts'), '');
            const tree = buildDirectoryTree(dir);
            expect(tree.split('\n')[0]).toBe(path.basename(dir));
        });
        it('lists files and subdirectories', () => {
            const dir = tmpDir('tree-files');
            fs.mkdirSync(path.join(dir, 'src'));
            fs.writeFileSync(path.join(dir, 'src', 'app.ts'), '');
            fs.writeFileSync(path.join(dir, 'index.ts'), '');
            const tree = buildDirectoryTree(dir);
            expect(tree).toContain('src');
            expect(tree).toContain('index.ts');
            expect(tree).toContain('app.ts');
        });
        it('skips node_modules and dist', () => {
            const dir = tmpDir('tree-skip');
            fs.mkdirSync(path.join(dir, 'node_modules'));
            fs.mkdirSync(path.join(dir, 'dist'));
            fs.writeFileSync(path.join(dir, 'index.ts'), '');
            const tree = buildDirectoryTree(dir);
            expect(tree).not.toContain('node_modules');
            expect(tree).not.toContain('dist');
            expect(tree).toContain('index.ts');
        });
        it('truncates when line count exceeds maxLines', () => {
            const dir = tmpDir('tree-trunc');
            for (let i = 0; i < 20; i++) {
                fs.writeFileSync(path.join(dir, `file-${i}.ts`), '');
            }
            const tree = buildDirectoryTree(dir, 10);
            const lines = tree.split('\n');
            expect(lines.length).toBeLessThanOrEqual(12);
            expect(tree).toContain('...');
        });
    });
    describe('writeContext', () => {
        it('creates .trem/context.md with stack info', () => {
            const dir = tmpDir('write-ctx');
            writePkg(dir, { name: 'my-project', devDependencies: { typescript: '^5.0.0', vitest: '^1.0.0' } });
            writeContext(dir);
            const contextPath = path.join(dir, '.trem', 'context.md');
            expect(fs.existsSync(contextPath)).toBe(true);
            const content = fs.readFileSync(contextPath, 'utf-8');
            expect(content).toContain('my-project');
            expect(content).toContain('TypeScript');
            expect(content).toContain('vitest');
        });
        it('creates .trem/ directory if it does not exist', () => {
            const dir = tmpDir('write-mkdir');
            writePkg(dir, { name: 'app' });
            writeContext(dir);
            expect(fs.existsSync(path.join(dir, '.trem', 'context.md'))).toBe(true);
        });
    });
});
//# sourceMappingURL=context-scanner.test.js.map