# Spec: trem — spec-driven AI development CLI

**Status**: draft  
**Date**: 2026-05-17  
**Author**: —  
**Version**: 0.1

---

## 1. Problem statement

The team uses Codex for development but without structure. Prompts are ad-hoc, there is no shared context between sessions, no standard for what "done" means before coding starts, and no consistent workflow for review and security. The result is inconsistent outputs, rework, and AI that operates without guardrails.

**trem** solves this by installing a lightweight, spec-driven workflow directly into each project. It standardizes how the team goes from idea → spec → architecture → implementation → review, using focused subagents at each phase to keep context windows small and outputs predictable.

---

## 2. Goals

- Give the team a repeatable, installable workflow for AI-assisted development
- Enforce spec-first: no code before an approved spec exists
- Keep each AI call focused and context-minimal via subagents per phase
- Ship as a versioned npm package the team can pin and update
- Be simple enough that adoption requires no process change — just `npx trem init`
- Support multiple project types (frontend, backend, fullstack, lib) with tailored skill sets and structure per type
- Be agent-agnostic: work with Codex, Claude Code, and Cursor out of the box

## 3. Non-goals

- Not a replacement for Codex or Claude Code — trem orchestrates them
- Not a project management tool natively — task management happens via MCP integrations (v0.2+)
- Not opinionated about CI/CD — that's out of scope for v0.1
- Not multi-language in v0.1 — TypeScript/Node only

---

## 4. User stories

1. As a developer starting a new feature, I run `trem spec "add auth with JWT"` and get a structured spec I can approve or refine before touching code.
2. As a team lead, I run `trem init` in a new repo, pick the project type (frontend / backend / fullstack / lib), and the team immediately has a tailored AGENTS.md, the right skill set, and workflow context for that type of project.
3. As a developer who approved a spec, I choose to stop at the spec stage and generate a TDD (Technical Design Document) to hand off to the team — without going into architecture or execution.
4. As a tech lead producing a TDD, I choose whether to get a single unified document or a document with tasks already broken down and ready to implement or push to a project management tool.
5. As a developer, I run `trem arch` after approving the spec and get an architecture document with component breakdown and ADRs before writing a line of code.
6. As a developer, I run `trem review` after implementation and get a quality + security report that catches issues before PR.
7. As a developer, I run `trem status` at any time to see where in the workflow the current feature is.
8. As a team lead setting up a second project of the same type, I pick the same project type and get identical skill defaults — consistent across the team.

---

## 5. Functional requirements

### 5.1 `trem init`

- FR-01: Detect project name from `package.json`, fallback to directory name
- FR-02: **Ask which AI agent(s) the team uses** — present a multi-select list:
  ```
  Which AI agents does your team use? (space to select, enter to confirm)

  ◉ Codex (OpenAI)
  ◯ Claude Code (Anthropic)
  ◯ Cursor
  ```
  At least one must be selected. Multiple selections allowed (mixed teams). Store as `agent.agents[]` in config.
- FR-02a: Ask which agent is the **primary** (used for `trem` subagent calls). If only one selected, skip this question. If multiple, ask:
  ```
  Which agent should trem use to run subagents?
  > Codex / Claude Code / Cursor
  ```
- FR-03: **Ask which project type to install** — present a selection list (see section 5.9 for types). This determines which skill set and AGENTS.md variant are installed.
- FR-04: Create `.trem/` directory structure: `skills/`, `specs/`, `tasks/`, `decisions/`, `docs/`
- FR-05: Scan the project and generate `.trem/context.md` with: project name, stack (runtime, language, framework, test runner, linter, package manager), detected conventions (Zod, Prisma, Drizzle, Tailwind, etc.), and abbreviated directory tree (max 60 lines, skip `node_modules`, `dist`, `.git`)
- FR-06: Copy the skill set for the selected project type to `.trem/skills/` — only if not already present (never overwrite customized skills)
- FR-07: **Install agent-specific instruction files** for each selected agent (see section 5.10):
  - Codex → generate or update `AGENTS.md` in project root
  - Claude Code → generate or update `CLAUDE.md` in project root
  - Cursor → generate or update `.cursorrules` in project root
  All three files convey the same workflow rules, adapted to each agent's conventions and file format.
- FR-08: Store config in `.trem/config.yaml` (see updated schema below)
- FR-09: Initialize `.trem/state.json` with phase `init` and all gates `pending`
- FR-10: If already initialized, ask for confirmation before overwriting (unless `--force`). When reinitializing, allow changing the agent selection or project type — warn that this will regenerate instruction files and may replace skills not yet customized.

### 5.9 Project types

Each project type maps to a named skill set and AGENTS.md variant bundled in the package.

| Type key | Display name | Included skills | Extra conventions in AGENTS.md |
|---|---|---|---|
| `frontend` | Frontend (React / Next.js / Vue) | spec, arch, review, security, tasks, **ui-patterns**, **accessibility** | Component structure, state management patterns, no business logic in UI, CSS conventions |
| `backend` | Backend (API / services) | spec, arch, review, security, tasks, **api-design**, **data-modeling** | REST/RPC conventions, auth patterns, error handling standards, DB migration rules |
| `fullstack` | Fullstack (frontend + backend in one repo) | all of the above combined | Both sets merged; clear boundary rules between layers |
| `lib` | Library / SDK / package | spec, arch, review, security, tasks, **public-api**, **versioning** | Semver rules, no side effects in exports, backward compat gates, bundle size awareness |
| `cli` | CLI tool | spec, arch, review, security, tasks, **cli-ux** | Argument design, error output to stderr, exit codes, help text standards |

- FR-11: Each type's skill files live in `src/skills/<type>/` inside the package
- FR-12: All types share a `src/skills/common/` base (spec.md, security.md, tasks.md) that is always installed
- FR-13: Type-specific skills extend or override the common base — if a type-specific `spec.md` exists, it takes precedence over common; otherwise common is used
- FR-14: The project type is displayed in `trem status` output
- FR-15: `trem init --type <key>` skips the interactive selection (useful for scripting or CI setup)

### 5.2 `trem spec [idea]`

- FR-16: Accept idea as CLI argument, `--file <path>` to load from file, or interactive prompt if neither provided
- FR-17: Load `.trem/skills/spec.md` as system prompt for the subagent
- FR-18: Load `.trem/context.md` as project context injected into user message
- FR-19: Run spec subagent with isolated context (skill + context + idea only — no other state)
- FR-20: Write output to `.trem/specs/YYYY-MM-DD-<slug>.md`
- FR-21: Show preview (first 20 lines) of generated spec in terminal
- FR-22: Present gate with **branching options** after approval:

  ```
  ✓ Spec approved. What would you like to do next?

  [1] Generate TDD — produce a technical design document for the team
  [2] Continue to architecture — start building with AI (trem arch)
  [3] Stop here — I'll decide later
  ```

  - Option 1 → run `trem tdd` flow inline (see 5.3)
  - Option 2 → set `gates.spec = approved`, `phase = arch`, proceed to architecture
  - Option 3 → set `gates.spec = approved`, `phase = tdd_or_arch`, exit cleanly
  - edit → print file path, prompt user to edit manually, re-run on next `trem spec` call
  - abort → do nothing, allow resuming later

- FR-23: Block `trem arch` and `trem tdd` if `gates.spec !== approved`

### 5.3 `trem tdd`

Generates a Technical Design Document from an approved spec. This is a human-readable artifact intended for the team — it does not require proceeding to AI-driven implementation.

- FR-24: Require `gates.spec === approved` to run
- FR-25: Load the approved spec from `.trem/specs/`
- FR-26: Load `.trem/context.md` and `.trem/skills/tdd.md`
- FR-27: Ask the user which TDD mode they want:

  ```
  What kind of TDD would you like to generate?

  [1] Unified document  — single .md file covering design, decisions, and approach
  [2] Document + tasks  — unified doc AND a broken-down task list (small, executable tasks)
  ```

- FR-28: **Mode 1 — Unified document**: run a single TDD subagent. Output a single `.trem/docs/<feature>-tdd.md` containing:
  - Summary (1 paragraph)
  - Problem being solved
  - Technical approach and key decisions
  - Component or module breakdown
  - Data model changes (if any)
  - API changes (if any)
  - Dependencies introduced
  - Risks and open questions
  - Definition of done (measurable)

- FR-29: **Mode 2 — Document + tasks**: run TDD subagent (same as mode 1) AND a task decomposer subagent in sequence. Task decomposer receives the TDD as input and produces tasks in `.trem/tasks/<feature>/T-NNN.md` — same format as `trem tasks` (title, description, files, acceptance criteria, complexity, dependencies). The two agents run sequentially, not in parallel, so tasks are grounded in the finalized TDD.

- FR-30: After generating, show preview and present gate: approve / edit / abort
  - approve → set `gates.tdd = approved`, store TDD file path in state
  - edit → print file path for manual editing
  - abort → do nothing

- FR-31: After TDD is approved, if tasks were generated (mode 2), ask:

  ```
  Tasks generated in .trem/tasks/<feature>/. What next?

  [1] Push to project management tool (requires MCP integration)
  [2] Keep as local markdown files only
  ```

  - Option 1 → invoke the MCP push flow (see section 5.10)
  - Option 2 → exit cleanly

- FR-32: `trem tdd` is a valid **exit point** — the workflow ends here legitimately. It does not block or require `trem arch`.
- FR-33: `trem tdd --mode unified` and `trem tdd --mode tasks` skip the interactive mode selection
- FR-34: TDD docs are committed to git: add `.trem/docs/` to "what to commit" guidance

### 5.4 `trem arch`

- FR-35: Load the most recently approved spec from `.trem/specs/` (or `--spec <name>` to specify)
- FR-36: Load `.trem/skills/arch.md` as system prompt
- FR-37: Run arch subagent with: arch skill + context.md + spec content (no full repo dump)
- FR-38: Write architecture document to `.trem/specs/<feature>-arch.md`
- FR-39: Run a second subagent (ADR agent) with a focused prompt to extract 2-4 architecture decisions and write them to `.trem/decisions/ADR-NNN-<feature>.md`
- FR-40: Present gate: approve / edit / abort
- FR-41: Block `trem tasks` if `gates.arch !== approved`

### 5.5 `trem tasks`

- FR-42: Load approved arch doc
- FR-43: Run task decomposer subagent: produces a list of atomic, independently executable tasks
- FR-44: Write tasks to `.trem/tasks/<feature>/T-NNN.md`, one file per task
- FR-45: Each task file includes: title, description, files to create/modify, acceptance criteria (measurable), complexity (S/M/L), dependencies on other tasks
- FR-46: Present gate: approve / edit / abort
- FR-47: After approval, ask if user wants to push tasks to a project management tool (same MCP flow as FR-31)
- FR-48: Block `trem review` recommendation (non-blocking) if `gates.tasks !== approved`

### 5.6 `trem review`

- FR-49: Detect changed files via `git diff --name-only HEAD` (fallback: ask user to specify)
- FR-50: Load `.trem/skills/review.md` and `.trem/skills/security.md`
- FR-51: Run two subagents with isolated context:
  - Quality agent: review skill + changed file contents + relevant spec
  - Security agent: security skill + only files touching auth/APIs/data/external services
- FR-52: Each agent outputs structured findings: severity (critical / major / minor), location, description, suggestion
- FR-53: Merge findings into `.trem/specs/<feature>-review.md`
- FR-54: Print summary to terminal: total findings by severity
- FR-55: Exit with code 1 if any `critical` findings exist (for CI use)
- FR-56: Support `--only quality` or `--only security` to run a single agent
- FR-57: Present gate: approve / request changes

### 5.7 `trem status`

- FR-58: Print current phase, current feature name, gate statuses, and next recommended command
- FR-59: Print selected project type from config
- FR-60: Indicate if current feature took the TDD exit path or the arch/implementation path
- FR-61: List all specs and TDDs in `.trem/specs/` and `.trem/docs/` with their status

### 5.8 Skill system

- FR-62: Bundled skills shipped inside the npm package at `src/skills/`
- FR-63: Local skills in `.trem/skills/` always take precedence over bundled skills
- FR-64: Skill files are plain markdown — no special syntax required
- FR-65: `trem init` copies skills to `.trem/skills/` only if the file doesn't exist yet
- FR-66: Common skills (always installed): `spec.md`, `arch.md`, `review.md`, `security.md`, `tasks.md`, **`tdd.md`**
- FR-67: Type-specific skills installed on top of common, per the table in section 5.9

### 5.9 Project types

Each project type maps to a named skill set and AGENTS.md variant bundled in the package.

| Type key | Display name | Included skills | Extra conventions in AGENTS.md |
|---|---|---|---|
| `frontend` | Frontend (React / Next.js / Vue) | spec, arch, review, security, tasks, tdd, **ui-patterns**, **accessibility** | Component structure, state management patterns, no business logic in UI, CSS conventions |
| `backend` | Backend (API / services) | spec, arch, review, security, tasks, tdd, **api-design**, **data-modeling** | REST/RPC conventions, auth patterns, error handling standards, DB migration rules |
| `fullstack` | Fullstack (frontend + backend in one repo) | all of the above combined | Both sets merged; clear boundary rules between layers |
| `lib` | Library / SDK / package | spec, arch, review, security, tasks, tdd, **public-api**, **versioning** | Semver rules, no side effects in exports, backward compat gates, bundle size awareness |
| `cli` | CLI tool | spec, arch, review, security, tasks, tdd, **cli-ux** | Argument design, error output to stderr, exit codes, help text standards |

- FR-68: Each type's skill files live in `src/skills/<type>/` inside the package
- FR-69: All types share a `src/skills/common/` base that is always installed
- FR-70: Type-specific skills extend or override the common base
- FR-71: The project type is displayed in `trem status` output
- FR-72: `trem init --type <key>` skips the interactive selection

### 5.10 Agent instruction files

Each supported agent reads a different file for project-level instructions. trem generates the correct file(s) based on the agent selection at init. All files convey identical workflow rules — the content is the same, the format adapts to each agent's conventions.

| Agent | File generated | Format notes |
|---|---|---|
| Codex | `AGENTS.md` (project root) | Standard markdown; Codex reads this automatically |
| Claude Code | `CLAUDE.md` (project root) | Standard markdown; Claude Code reads this automatically |
| Cursor | `.cursorrules` (project root) | Plain text / markdown; Cursor reads this automatically |

- FR-11a: All three files are generated from the same template data (project type, skill index, gate rules, security checklist, context pointer) — only the header, formatting conventions, and any agent-specific instructions differ
- FR-11b: `trem init --agents codex,claude,cursor` skips the interactive agent selection
- FR-11c: If the user selects multiple agents, all corresponding files are generated and kept in sync — regenerating one regenerates all (e.g. `trem init --force` updates all)
- FR-11d: All generated instruction files are committed to git (they are team configuration, not personal)
- FR-11e: Cursor's `.cursorrules` is plain text — no markdown headers, concise, imperative tone. Same rules as AGENTS.md but written as short directives:
  ```
  Always read .trem/specs/ before writing any code.
  Never implement without an approved spec.
  Run trem spec before starting any feature.
  ...
  ```

### 5.11 Subagent runner

The runner is the only component that calls an AI agent. It must be swappable per agent without changing any command logic.

- FR-73: Each subagent call is a separate, isolated invocation of the configured primary agent
- FR-74: Prompt is built as: system section (skill) + task section (user message with context injected) — same structure regardless of agent
- FR-75: Prompt is written to a temp file to avoid shell escaping issues
- FR-76: The runner dispatches to the correct adapter based on `agent.primary` in config:

  ```typescript
  interface AgentAdapter {
    name: string
    run(promptFile: string, outputFile?: string): Promise<string>
    isAvailable(): Promise<boolean>   // checks if the CLI is on PATH
  }
  ```

- FR-77: **Codex adapter**: calls `codex --full-auto --quiet <prompt>` — reads prompt file content, passes as argument
- FR-78: **Claude Code adapter**: calls `claude --print <prompt-file>` — uses `--print` flag for non-interactive output
- FR-79: **Cursor adapter**: Cursor has no headless CLI mode in v0.1 — if Cursor is selected as primary, trem prints a warning at init and falls back to a manual workflow prompt:
  ```
  ! Cursor does not support headless subagent calls.
  trem will generate prompt files you can paste into Cursor manually.
  Set agent.primary to codex or claude for automated subagent execution.
  ```
- FR-80: `trem init` warns clearly if the selected primary agent's CLI is not found on PATH:
  ```
  ! codex not found on PATH. Install it before running subagents.
    https://github.com/openai/codex
  ```
- FR-81: Timeout: 5 minutes per subagent call (applies to Codex and Claude Code adapters)
- FR-82: On failure: print error with agent name, do not advance gate, allow retry

### 5.11 MCP integration layer (v0.2 — designed now, implemented later)

This section defines the integration contract so the architecture supports it from day one, even though the implementation is deferred.

**Design principle**: trem never calls project management APIs directly. All external integrations go through MCP servers, keeping trem itself dependency-free and provider-agnostic.

- FR-79: Define a `TremTask` interface (TypeScript) that is the canonical task shape trem produces internally. All task files and MCP pushes use this shape:

  ```typescript
  interface TremTask {
    id: string           // e.g. "T-001"
    title: string
    description: string
    files: string[]      // files to create or modify
    acceptance: string[] // measurable criteria
    complexity: 'S' | 'M' | 'L'
    dependencies: string[]
    feature: string      // parent feature slug
    phase?: string       // optional: which phase produced this task
  }
  ```

- FR-80: Define a `McpProvider` interface that any integration must implement:

  ```typescript
  interface McpProvider {
    name: string                              // e.g. "clickup", "linear", "jira"
    pushTasks(tasks: TremTask[]): Promise<PushResult[]>
    getProjectId(): Promise<string>           // prompt or read from config
  }

  interface PushResult {
    taskId: string      // ID in the external tool
    tremId: string     // e.g. "T-001"
    url: string         // link to the created task
  }
  ```

- FR-81: `src/integrations/` directory holds one file per provider — not shipped in v0.1, but the directory and interface are created as stubs
- FR-82: When the MCP push flow is triggered (FR-31, FR-47), trem checks `config.yaml` for `integrations.mcp.provider`. If not configured, prints:

  ```
  No MCP integration configured.
  To push tasks to ClickUp, Linear, or Jira, add to .trem/config.yaml:

  integrations:
    mcp:
      provider: clickup   # or: linear | jira
      projectId: "your-project-id"
  ```

- FR-83: In v0.1, the MCP push always falls through gracefully — tasks remain as local markdown files, no error is thrown
- FR-84: `config.yaml` schema includes `integrations.mcp` block from day one (even if empty):

  ```yaml
  integrations:
    mcp:
      provider: null     # clickup | linear | jira | null
      projectId: null
  ```

---

## 6. Non-functional requirements

- NFR-01: `trem init` must complete in under 10 seconds on a typical Node project
- NFR-02: Each subagent call must be stateless — no shared in-memory state between calls
- NFR-03: All artifacts are plain markdown files, human-readable and git-committable
- NFR-04: The package must work with `npx` without global install
- NFR-05: No LLM API calls from trem itself — all model calls go through the selected agent's CLI
- NFR-06: Must work on macOS and Linux (Windows not required in v0.1)
- NFR-07: Node.js ≥ 20 required
- NFR-08: Adding a new agent adapter must require changes only in `src/agents/adapters/` — no changes to command logic

---

## 7. Technical approach

### Stack

| Layer | Choice | Reason |
|---|---|---|
| Language | TypeScript | Matches team's stack |
| CLI framework | `commander` | Mature, typed, zero magic |
| Interactive prompts | `enquirer` | Better UX than readline, no deps |
| Process execution | `execa` | Safe subprocess handling |
| Spinner/output | `ora` + `chalk` | Standard CLI UX |
| Validation | `zod` | Runtime safety on state.json |
| Build | `tsc` | No bundler needed for a CLI |
| Dev runner | `tsx` | Run TS directly during development |

### Directory layout (package)

```
trem-cli/
├── bin/
│   └── trem.ts
├── src/
│   ├── commands/
│   │   ├── init.ts
│   │   ├── spec.ts
│   │   ├── tdd.ts
│   │   ├── arch.ts
│   │   ├── tasks.ts
│   │   ├── review.ts
│   │   └── status.ts
│   ├── agents/
│   │   ├── runner.ts              # runAgent(), loadSkill(), dispatches to adapter
│   │   ├── context-scanner.ts
│   │   └── adapters/
│   │       ├── types.ts           # AgentAdapter interface
│   │       ├── codex.ts           # Codex adapter
│   │       ├── claude.ts          # Claude Code adapter
│   │       └── cursor.ts          # Cursor adapter (manual/stub in v0.1)
│   ├── integrations/
│   │   ├── types.ts
│   │   ├── clickup.ts
│   │   ├── linear.ts
│   │   └── jira.ts
│   ├── skills/
│   │   ├── common/
│   │   │   ├── spec.md
│   │   │   ├── arch.md
│   │   │   ├── tdd.md
│   │   │   ├── review.md
│   │   │   ├── security.md
│   │   │   └── tasks.md
│   │   ├── frontend/
│   │   │   ├── spec.md
│   │   │   ├── tdd.md
│   │   │   ├── ui-patterns.md
│   │   │   └── accessibility.md
│   │   ├── backend/
│   │   │   ├── spec.md
│   │   │   ├── tdd.md
│   │   │   ├── api-design.md
│   │   │   └── data-modeling.md
│   │   ├── fullstack/
│   │   │   └── spec.md
│   │   ├── lib/
│   │   │   ├── public-api.md
│   │   │   └── versioning.md
│   │   └── cli/
│   │       └── cli-ux.md
│   ├── templates/
│   │   ├── agents-frontend.md     # AGENTS.md / CLAUDE.md template per type
│   │   ├── agents-backend.md
│   │   ├── agents-fullstack.md
│   │   ├── agents-lib.md
│   │   ├── agents-cli.md
│   │   ├── cursorrules-frontend   # .cursorrules template per type
│   │   ├── cursorrules-backend
│   │   ├── cursorrules-fullstack
│   │   ├── cursorrules-lib
│   │   └── cursorrules-cli
│   ├── project-types.ts
│   ├── utils/
│   │   └── prompt.ts
│   └── state.ts
├── package.json
└── tsconfig.json
```

### State machine

```
                        ┌─ tdd ──────────────────────────────────────────► done (team doc)
                        │    └─ tdd + tasks ──────────────────────────────► done (team doc + tasks)
                        │              └─ [mcp push] ────────────────────► done (pushed to PM tool)
spec ──► gate ──────────┤
                        └─ arch ──► gate ──► tasks ──► gate ──► [exec] ──► review ──► gate ──► done
```

State phases: `init | spec | tdd_or_arch | tdd | arch | tasks | execution | review | done`

Gates: `pending | approved | skipped`

The TDD path (`spec → tdd → done`) is a **complete and valid workflow exit**. It does not require proceeding to `arch` or `execution`. Both paths share the same `gates.spec` approval — the branch decision happens after spec is approved.

### Subagent isolation pattern

Every subagent receives exactly:
```
SYSTEM: <skill.md content>

---

TASK:
<context.md>        ← always included, compact
<relevant artifact> ← only the artifact for this phase
<specific instruction + output file path>
```

Nothing else. No chat history. No full repo. This is what keeps context windows small and outputs focused.

### Project layout installed into user's repo

```
<user-project>/
├── AGENTS.md
└── .trem/
    ├── config.yaml               # includes project.type and integrations block
    ├── context.md                # gitignored
    ├── state.json                # gitignored
    ├── skills/                   # committed to git
    │   ├── spec.md
    │   ├── arch.md
    │   ├── tdd.md                # new
    │   ├── review.md
    │   ├── security.md
    │   ├── tasks.md
    │   └── <type-specific>.md
    ├── specs/                    # committed to git
    ├── docs/                     # committed to git — TDD outputs live here
    │   └── 2026-05-17-add-auth-tdd.md
    ├── tasks/                    # committed to git
    └── decisions/                # committed to git
```

**What to commit**: `AGENTS.md`, `.trem/skills/`, `.trem/specs/`, `.trem/docs/`, `.trem/decisions/`, `.trem/tasks/`, `.trem/config.yaml`  
**What to gitignore**: `.trem/state.json`, `.trem/context.md`

`config.yaml` example after `trem init` with type `backend`, agents Codex + Claude Code:

```yaml
project:
  name: "my-api"
  type: backend

agent:
  agents:
    - codex
    - claude
  primary: codex          # which agent trem uses for subagent calls

workflow:
  gates:
    spec: true
    tdd: true
    arch: true
    tasks: true
    review: true
  security:
    required: true

integrations:
  mcp:
    provider: null     # clickup | linear | jira | null
    projectId: null
```

---

## 8. Skill file format

Skills are plain markdown with no special syntax. They are used verbatim as the system prompt for a subagent. Example structure:

```markdown
# Skill: Spec generation

## Your role
You are a senior engineer helping a team produce precise, implementable specifications.

## What you receive
- A project context summary (stack, conventions, structure)
- A raw idea, feature request, or bug description from the developer

## What you must produce
A specification document with the following sections: ...

## Rules
- Never write code in a spec
- Requirements must be testable
- ...
```

The team customizes these files freely. trem only reads them — it never writes to them after init.

---

## 9. `.gitignore` additions

trem adds to `.gitignore` on init (if the file exists):

```
# trem
.trem/state.json
.trem/context.md
```

---

## 10. Open questions

| # | Question | Impact |
|---|---|---|
| Q1 | Should `trem review` support GitHub PR comments as input, or only local git diff? | Affects FR-49; defer to v0.2 |
| Q2 | Should state.json track multiple parallel features or only one active at a time? | v0.1: one active feature, others stored in `features` map |
| Q3 | Should there be a `trem context` command to manually regenerate `context.md` without full reinit? | Nice to have, defer to v0.2 |
| Q4 | Should bundled skills be user-overridable at org level (shared across projects)? | Defer to v0.2 — would need a config in `~/.trem/` |
| Q5 | Should `trem init` allow selecting multiple types? | v0.1: use `fullstack`; custom composition deferred to v0.2 |
| Q6 | Should there be a `trem type` command to change type after init? | Defer to v0.2 |
| Q7 | For TDD mode 2, should the task decomposer run in parallel with TDD generation or always after? | v0.1: sequential (TDD first, tasks after) — guarantees tasks are grounded in the final TDD |
| Q8 | Which MCP provider to implement first in v0.2 — ClickUp, Linear, or Jira? | Depends on team's current tooling; Linear likely simplest API |
| Q9 | Should pushed tasks link back to the TDD doc URL (e.g. as a task description attachment)? | Yes — but only if the TDD is in a shared location (GitHub, Notion); defer decision to v0.2 |
| Q10 | Should Cursor support be improved in v0.2 with a "paste mode" that auto-copies the prompt to clipboard? | Good UX improvement for Cursor users; low effort, defer to v0.2 |
| Q11 | If a team uses both Codex and Claude Code, should trem support running the same subagent on both and diffing results? | Interesting but complex; defer to v0.2+ |

---

## 11. Definition of done

- [ ] `npx trem init` prompts for agent selection (multi-select: Codex / Claude Code / Cursor) and project type
- [ ] Selecting Codex generates `AGENTS.md`; Claude Code generates `CLAUDE.md`; Cursor generates `.cursorrules`; selecting multiple generates all corresponding files
- [ ] All 5 project types selectable and produce distinct skill sets in `.trem/skills/`
- [ ] `trem init --type backend --agents codex,claude` skips interactive selections
- [ ] `trem init` warns if the primary agent CLI is not found on PATH
- [ ] Cursor selected as primary shows a clear warning that headless subagents are not supported
- [ ] `trem spec "add JWT auth"` produces a spec file and presents the branching gate (TDD / arch / stop)
- [ ] `trem tdd` (mode 1) produces a unified TDD document in `.trem/docs/`
- [ ] `trem tdd` (mode 2) produces a TDD document AND task files in `.trem/tasks/`
- [ ] After task generation, user is offered the MCP push option (which gracefully no-ops in v0.1)
- [ ] `trem arch` reads the approved spec and produces an arch doc + at least one ADR
- [ ] `trem tasks` reads the approved arch and produces at least 3 task files; offers MCP push
- [ ] `trem review` runs two subagents and produces a review report; exits with code 1 on critical findings
- [ ] `trem status` shows current path, agent config, project type, gate states, and next command
- [ ] `AgentAdapter` interface exists in `src/agents/adapters/types.ts`; Codex and Claude Code adapters fully implemented; Cursor adapter is a documented stub
- [ ] `TremTask` and `McpProvider` interfaces exist; provider stubs exist with correct shape
- [ ] All bundled skills including `tdd.md` installed and usable without customization
- [ ] Package publishable via `npm publish` and runnable via `npx @your-org/trem`
- [ ] Works on macOS and Ubuntu (Node 20+)
- [ ] README documents: install, init, agent selection, project types, both workflow paths (TDD and arch), skill customization, MCP roadmap

---

## 12. Implementation order (suggested)

1. **Scaffold** — package.json, tsconfig, bin/trem.ts with commander wiring (`init`, `spec`, `tdd`, `arch`, `tasks`, `review`, `status` stubs)
2. **State module** — add `agents[]`, `primaryAgent`, `projectType`, `tddFile`, `path` fields to schema
3. **Agent adapter types** — `src/agents/adapters/types.ts` with `AgentAdapter` interface
4. **Agent adapters** — `codex.ts` and `claude.ts` fully implemented; `cursor.ts` as documented stub
5. **Integration types** — `src/integrations/types.ts` with `TremTask`, `McpProvider`, `PushResult`; provider stubs
6. **Project types module** — `project-types.ts` with type → skill manifest + template map
7. **Context scanner** — reads project files, outputs `context.md`
8. **`trem init`** — agent multi-select, primary agent, PATH check, type selection, skill copy, all instruction files (AGENTS.md / CLAUDE.md / .cursorrules), config with integrations block
9. **Agent runner** — `runner.ts` dispatching to adapter via config
10. **Bundled skills** — common skills first (including `tdd.md`); then frontend + backend type skills
11. **Instruction file templates** — AGENTS.md / CLAUDE.md templates per type; `.cursorrules` templates per type
12. **`trem spec`** — full implementation with branching gate
13. **`trem tdd`** — mode 1 (unified doc), then mode 2 (doc + tasks), then MCP prompt stub
14. **`trem arch`** — including ADR subagent
15. **`trem tasks`** — task decomposition with MCP prompt stub
16. **`trem review`** — parallel quality + security agents
17. **`trem status`** — show agents, path, type, phase, gates
18. **Remaining skill sets** — fullstack, lib, cli types + their tdd.md variants
19. **Polish** — error handling, `--help` text, .gitignore patching, README
20. **Publish** — npm publish flow, npx test

---

## 13. npm publish checklist

```bash
# 1. Build
npm run build

# 2. Test locally with npx
npm pack
npx ./trem-0.1.0.tgz init

# 3. Check what's in the package
npm publish --dry-run

# 4. Make sure these are in package.json:
#    "bin": { "trem": "./dist/bin/trem.js" }
#    "files": ["dist/", "src/skills/"]
#    "engines": { "node": ">=20.0.0" }

# 5. Publish
npm publish --access public   # for @your-org/trem scoped package
```

For the scoped package name: change `"name"` in package.json to `"@your-org/trem"` and make sure the org exists on npmjs.com.

---

## Appendix A — AGENTS.md template

The generated AGENTS.md should clearly tell Codex:
1. Never write code without a spec in `.trem/specs/`
2. Where to find skills and what each skill covers
3. The gate rules (don't skip phases)
4. The security checklist to run before marking anything done
5. How to read `.trem/context.md` for project conventions

## Appendix B — Skill writing guide

Each skill file should answer:
- What is your role in this phase?
- What input will you receive?
- What must your output contain?
- What are the hard rules (never do X, always do Y)?
- What does good output look like? (examples help)

Keep skills under 400 lines. Longer skills degrade subagent focus.
