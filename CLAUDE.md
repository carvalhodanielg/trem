# trem — development guide

## Running the CLI locally

```bash
npm run dev -- <command>         # e.g. npm run dev -- init --type backend
npx tsx bin/trem.ts <command>    # equivalent
```

## Building

```bash
npm run build    # compiles TypeScript to dist/
```

## Testing

Tests use **vitest**. Every module in `src/` must have a corresponding test file.

```bash
npm test           # run all tests once
npm run test:watch # run in watch mode during development
```

### Test file conventions

- Test files live next to the source file: `src/commands/init.ts` → `src/commands/init.test.ts`
- Use `describe` blocks matching the module name and `it` blocks describing behavior
- Do not mock the filesystem — use `tmp` directories via `os.tmpdir()` + a unique suffix
- Do not mock subagent calls in unit tests — stub the `AgentAdapter` interface instead
- Commands that read `.trem/state.json` must be tested with both a valid state and a missing/corrupted state
- Gate-blocking logic (e.g. "arch blocked if spec not approved") must have dedicated test cases

### What must be tested

| Module | What to cover |
|---|---|
| `src/state.ts` | read/write round-trip, Zod validation on bad input, defaults |
| `src/commands/*.ts` | each gate check, happy path, missing-state path |
| `src/agents/adapters/*.ts` | `isAvailable()` when CLI is on/off PATH; `run()` output parsing |
| `src/agents/runner.ts` | correct adapter dispatched per config; timeout handling |
| `src/agents/context-scanner.ts` | stack detection from package.json fixtures |
| `src/project-types.ts` | each type returns correct skill list; unknown type throws |

## Code conventions

- TypeScript strict mode — no `any`, no type assertions without a comment explaining why
- ESM throughout (`"type": "module"` in package.json)
- No comments explaining what the code does — only why when non-obvious
- Errors print to stderr; normal output to stdout
- Use `chalk` for color, `ora` for spinners — never raw `console.log` in command handlers (only in stubs)
