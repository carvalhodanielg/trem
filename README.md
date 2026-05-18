# trem

Spec-driven AI development CLI. Enforces a repeatable workflow from idea to reviewed code using Codex, Claude Code, or Cursor as subagents.

- No ad-hoc prompts — every AI call is driven by a focused skill file and isolated context
- Spec-first — code cannot start without an approved spec
- Context windows stay small — each subagent receives only what it needs for its phase
- Agent-agnostic — works with Codex, Claude Code, and Cursor out of the box

---

## Install

```bash
npm install -g trem
```

Or run without installing:

```bash
npx trem <command>
```

Requires Node.js 20+.

---

## Quick start

```bash
# 1. Initialize trem in your project
trem init

# 2. Write a spec for a feature
trem spec "add JWT authentication"

# 3. After approving the spec, choose a path:
#    - Generate a TDD for the team  →  trem tdd
#    - Go into full arch + build     →  trem arch
```

---

## Agent selection

`trem init` asks which AI agents your team uses. Based on your selection, trem installs the corresponding instruction file(s) in your project root:

| Agent | File installed | Notes |
|---|---|---|
| Codex (OpenAI) | `AGENTS.md` | Codex reads this automatically |
| Claude Code (Anthropic) | `CLAUDE.md` | Claude Code reads this automatically |
| Cursor | `.cursorrules` | Plain-text directives; Cursor reads this automatically |

Multiple agents can be selected. If you select more than one, all corresponding files are generated and kept in sync.

**Cursor caveat:** Cursor has no headless CLI mode. If Cursor is selected as the primary agent, trem will generate prompt files for manual use instead of running subagents automatically. Set `agent.primary` to `codex` or `claude` for automated execution.

**PATH check:** If the primary agent's CLI is not found on PATH, trem warns you at init with the install URL.

Skip interactive selection with flags:

```bash
trem init --type backend --agents codex,claude
```

---

## Project types

Each project type installs a tailored skill set and instruction file:

| Type | Key | Skills installed |
|---|---|---|
| Frontend (React / Next.js / Vue) | `frontend` | spec, arch, review, security, tasks, tdd, ui-patterns, accessibility |
| Backend (API / services) | `backend` | spec, arch, review, security, tasks, tdd, api-design, data-modeling |
| Fullstack (frontend + backend) | `fullstack` | all of the above combined |
| Library / SDK / package | `lib` | spec, arch, review, security, tasks, tdd, public-api, versioning |
| CLI tool | `cli` | spec, arch, review, security, tasks, tdd, cli-ux |

---

## Workflow paths

After a spec is approved, you choose one of two paths:

### TDD path — produce a design document for the team

```
trem spec "<idea>"
    └─ approve ─► trem tdd
                      └─ mode 1: unified doc  →  .trem/docs/<feature>-tdd.md
                      └─ mode 2: doc + tasks  →  .trem/docs/ + .trem/tasks/
```

The TDD path is a complete workflow exit. It does not require proceeding to architecture or implementation.

### Arch path — build with AI agents

```
trem spec "<idea>"
    └─ approve ─► trem arch
                      └─ approve ─► trem tasks
                                        └─ approve ─► implement ─► trem review
```

---

## Commands

| Command | Description |
|---|---|
| `trem init` | Initialize trem: agent selection, project type, skill install, instruction files |
| `trem spec [idea]` | Generate a spec from an idea; present branching gate (TDD / arch / stop) |
| `trem tdd` | Generate a Technical Design Document from the approved spec (two modes) |
| `trem arch` | Generate an architecture document + ADRs from the approved spec |
| `trem tasks` | Decompose the approved architecture into atomic task files |
| `trem review` | Run quality + security review on changed files; exits with code 1 on critical findings |
| `trem status` | Show current phase, gate states, project type, agent config, and next recommended command |
| `trem next` | Auto-run the next step in the workflow |

### Key flags

```bash
trem spec --file path/to/idea.md    # load idea from file
trem tdd --mode unified             # skip mode selection
trem tdd --mode tasks               # skip mode selection
trem arch --spec <name>             # specify which spec to use
trem review --only quality          # run only the quality agent
trem review --only security         # run only the security agent
trem init --force                   # reinitialize without confirmation
```

---

## Skill customization

Skills are plain markdown files used as the system prompt for each subagent. They live in `.trem/skills/` after init.

To customize a skill, edit the file directly:

```
.trem/skills/spec.md       ← spec generation rules
.trem/skills/arch.md       ← architecture design rules
.trem/skills/review.md     ← quality review rules
.trem/skills/security.md   ← security checklist
.trem/skills/tasks.md      ← task decomposition rules
.trem/skills/tdd.md        ← TDD generation rules
```

Local skills always take precedence over bundled skills. trem never overwrites a skill file that already exists — your customizations are safe across reinit.

Commit `.trem/skills/` to git so the whole team shares the same skill set.

---

## What to commit

```
AGENTS.md          ← committed (team config)
CLAUDE.md          ← committed (team config)
.cursorrules       ← committed (team config)
.trem/config.yaml  ← committed (team config)
.trem/skills/      ← committed (team customizations)
.trem/specs/       ← committed (approved specs)
.trem/docs/        ← committed (TDDs)
.trem/tasks/       ← committed (task files)
.trem/decisions/   ← committed (ADRs)
```

`trem init` automatically adds these to `.gitignore`:

```
.trem/state.json
.trem/context.md
```

---

## MCP integrations (v0.2)

trem is designed to push tasks to project management tools via MCP servers, but this is deferred to v0.2. The interface and config structure are in place.

When the push flow is triggered (`trem tdd --mode tasks` or `trem tasks`), trem checks `.trem/config.yaml` for an MCP provider. If none is configured, it prints instructions and keeps tasks as local markdown files — no error is thrown.

To configure an integration when v0.2 ships, add to `.trem/config.yaml`:

```yaml
integrations:
  mcp:
    provider: linear    # clickup | linear | jira
    projectId: "your-project-id"
```

---

## Development

```bash
npm run dev -- <command>    # run locally with tsx (e.g. npm run dev -- init --type cli)
npm test                    # run all tests
npm run test:watch          # watch mode
npm run build               # compile TypeScript to dist/
```

### Publishing

```bash
npm run build
npm pack
npx ./trem-0.1.0.tgz init   # smoke test
npm publish --access public
```
