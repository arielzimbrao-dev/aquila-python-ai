<p align="center">
  <img src="assets/logo.svg" width="140" alt="aquila-python-ai logo — a red eagle head" />
</p>

<h1 align="center">aquila-python-ai</h1>

<p align="center">
  <b>Give your AI coding agents an eagle's eye.</b><br/>
  A battle-tested, spec-driven development method for <b>Python</b> — one install, the same discipline in
  <b>Claude Code</b>, <b>GitHub Copilot</b> and <b>OpenAI Codex</b>.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/aquila-python-ai"><img alt="npm" src="https://img.shields.io/npm/v/aquila-python-ai?color=E0234E&label=npm"></a>
  <img alt="Python" src="https://img.shields.io/badge/Python-3.10%E2%86%923.15-3776AB?logo=python&logoColor=white">
  <img alt="Claude Code" src="https://img.shields.io/badge/Claude%20Code-ready-D97757">
  <img alt="GitHub Copilot" src="https://img.shields.io/badge/GitHub%20Copilot-ready-24292f?logo=githubcopilot&logoColor=white">
  <img alt="Codex" src="https://img.shields.io/badge/OpenAI%20Codex-ready-10a37f">
  <img alt="Zero dependencies" src="https://img.shields.io/badge/dependencies-0-brightgreen">
  <a href="LICENSE"><img alt="MIT" src="https://img.shields.io/badge/license-MIT-blue"></a>
</p>

---

Version **0.7.0**


<!-- aquila-family:start -->
## The aquila family

The same method, one package per stack — each one speaks only its own technology (conventions, lint
plugins, presets). They share the mechanics: the git hook dispatcher (`.aquila-hooks/`, byte-identical in
every package), the CI workflow and the gates, so a NestJS or Django backend and a React or Next.js frontend in
the same repository work side by side. Upgrade them together. The Python packages are published to npm too (the
CLI needs Node ≥ 22) and vendor it in `.aquila/`: the Python project needs no `package.json`.

| Package | Stack |
|---|---|
| [**aquila-ai**](https://www.npmjs.com/package/aquila-ai) | NestJS |
| [**aquila-react-ai**](https://www.npmjs.com/package/aquila-react-ai) | React |
| [**aquila-next-ai**](https://www.npmjs.com/package/aquila-next-ai) | Next.js |
| [**aquila-python-ai**](https://www.npmjs.com/package/aquila-python-ai) | Python (libraries, CLIs, services) (this package) |
| [**aquila-django-ai**](https://www.npmjs.com/package/aquila-django-ai) | Django |
<!-- aquila-family:end -->

## Why aquila-python-ai?

AI agents write code fast. Left alone, they also **skip tests, ignore your architecture, use syntax and APIs
your Python version doesn't have, add dependencies without the lockfile, open 80-file PRs and burn through your
token budget** re-reading the whole repo.

aquila-python-ai turns any agent into a disciplined teammate:

| Without a method | With aquila-python-ai |
|---|---|
| The agent starts coding straight from a vague prompt | A **spec + 6-section plan**, then a hard stop until you say `plan approved` |
| Tests written after the fact (or never) | **TDD**: failing tests first, minimal code, gates green before "done" |
| Generic code that ignores Python idioms | **Python conventions**, version-aware |
| Every tool configured differently | **One method** for Claude Code, Copilot and Codex, generated from one config |
| 2,000-line context files loaded on every prompt | **Token economy**: ≤ 3.5 KB always loaded, the rest read on demand |
| Huge PRs approved out of fatigue | **Small-PR directive**: above 30 files (configurable) the agent proposes incremental PRs |
| "Works on my machine" | **Gates** in git hooks and a generated GitHub Actions workflow (setup-python, your package manager) |
| Docs that rot | **Doc-sync** checks: C4, ADRs and tracks updated in the same task |

## Install in 60 seconds

```bash
npx -y aquila-python-ai@latest init
```

No `package.json` needed: the CLI runs from npm once (Node ≥ 22) and copies itself, with the method, into the
versioned `.aquila/`. From then on everything is `node .aquila/bin/aquila.mjs …` — pinned to that version and
offline, in your hooks and in CI.

Then ask your agent for **`/aquila-init`**. It reads your codebase, confirms six choices with you and writes
the documentation the agents will rely on. That's it: `/aquila-plan` is ready.

## What lands in your project

```text
your-python-project/
├── .aquila/                         ← the method + the CLI (bin/) — synced from the package, committed
│   ├── bin/  core/  skills/  agents/  adapters/  schema/  stacks/  .claude-plugin/
├── .aquila-hooks/                   ← git hook dispatcher, shared by every aquila package in the repo
├── docs/
│   ├── ai/  CONTEXT.md · golden.md · aquila.json · skills/     ← what agents must know about YOUR project
│   ├── c4/  adr/  tracks/  reference/  runbooks/
├── .github/
│   ├── instructions/*.instructions.md                         ← per-folder rules (native in Copilot)
│   ├── copilot-instructions.md
│   └── workflows/aquila-gates.yml                             ← CI gates, generated
├── AGENTS.md  ·  CLAUDE.md                                    ← tiny routers every agent reads first
└── .claude/commands/aquila-*.md                               ← slash-command shortcuts
```

## One method, three agents

| | Claude Code | GitHub Copilot | OpenAI Codex |
|---|---|---|---|
| Entry point | `CLAUDE.md` → `AGENTS.md` | `copilot-instructions.md` + `AGENTS.md` | `AGENTS.md` |
| `/aquila-*` commands | ✅ plugin skills + shortcuts | ✅ `chat.agentSkillsLocations` | ✅ "aquila-plan …" |
| Roles (plan/tests/implement/review) | ✅ plugin agents | ✅ custom agents with handoffs | ✅ read as files |
| Per-folder rules | ✅ via the context map | ✅ native `.instructions.md` (also PR review) | ✅ via the context map |
| Guard against `--no-verify` / force push | ✅ PreToolUse hook | — (git hooks still apply) | — (git hooks still apply) |

## The methodology

### 1. Spec-Driven Development → Test-Driven Development

```mermaid
flowchart LR
    R([Request / ticket]) --> P["/aquila-plan<br/>spec.md + plan.md"]
    P --> H{"You:<br/>plan approved?"}
    H -- adjust --> P
    H -- yes --> T["aquila-tests<br/>failing tests"]
    T --> I["aquila-implement<br/>minimal code"]
    I --> G{"gate ci<br/>green?"}
    G -- no --> I
    G -- yes --> V["aquila-review<br/>diff review"]
    V --> D([You commit])
```

The plan is the contract (scope, files, test strategy, docs to update) and the human checkpoint stops the most
expensive failure mode: confidently building the wrong thing. Failing tests first give the agent an objective
"done" signal instead of its own opinion.

### 2. Four specialised roles

| Role | Job | Never does |
|---|---|---|
| `aquila-plan` | Turns a request into a self-contained plan | Write production code |
| `aquila-tests` | Writes the failing tests from the plan's cases | Touch the implementation |
| `aquila-implement` | Minimal code to make tests pass, golden-file style | Expand scope |
| `aquila-review` | Ranked findings: correctness, layers, tests, docs, Python, PR size | Approve its own work |

### 3. Python conventions, version-aware

Agents read the Python version your project targets (`.python-version` / `requires-python`, stamped into
`AGENTS.md`) and apply [`core/python.md`](core/python.md): no import-time side effects, an explicit public API,
type hints, specific exceptions chained with `from`, resources in `with`, settings read once, packaging through
the manifest **and** the lockfile, pytest patterns. The version notes list what each release adds (`match` 3.10,
`except*`/`tomllib` 3.11, PEP 695 generics 3.12, `warnings.deprecated` 3.13, t-strings 3.14), so the agent
**never writes syntax newer than your lowest supported Python**.

### 4. Golden files and a context map

`docs/ai/golden.md` points to one exemplary file per type (service, CLI command, adapter, test…): agents copy proven patterns from **your**
codebase. `docs/ai/CONTEXT.md` is a map: the agent opens only the section a task needs, and **code always beats
docs** when they disagree.

### 5. Quality gates, everywhere

```mermaid
flowchart LR
    E["edit"] --> PC["pre-commit<br/>format · lint"]
    PC --> PP["pre-push<br/>typecheck · test · lint-aquila"]
    PP --> CI["CI · aquila-gates.yml<br/>all gates + check"]
```

Gates are detected from the tools your project declares or configures — pytest/unittest, ruff, flake8, black,
mypy/pyright, coverage — run through your package manager (`uv run`, `poetry run`, `pdm run`, `pipenv run`), as
check-only commands. On top, **lint levels** (`off` / `standard` / `high`) add a catalog of principles, each
mapped to its Sonar rule when there is one and enforced with **ruff** (`ruff check --isolated` with the catalog's
codes: your own ruff config is never touched).

### 6. Token economy

What every agent loads on **every** prompt is capped (AGENTS.md 3.5 KB, CONTEXT.md 14.5 KB, per-folder rules
2.5 KB…) and `check` enforces it in CI. Before any task that reads the whole codebase, agents run
`node .aquila/bin/aquila.mjs tokens` and **ask for approval** when it would exceed 20 % of your monthly limit.

### 7. Small PRs by design

PRs above `review.prMaxFiles` changed files (**30** by default) get split: the plan proposes increments, and the
review flags oversized diffs with a concrete split (by layer, package or plan step).

## Commands

### Agent commands

Claude Code and Copilot: `/aquila-…` · Codex: "aquila-plan …".

| Command | What it does |
|---|---|
| `/aquila-init` | Sets up config, docs, CI, hooks and agents from the current state |
| `/aquila-plan` | Request → `spec.md` + `plan.md`, then stops for approval |
| `/aquila-execute` | Runs an approved plan: failing tests → code → gates → review |
| `/aquila-review` | Reviews a diff/PR (also code not written by the agent) |
| `/aquila-docs` | Generates/updates `CONTEXT.md`, golden files, per-folder rules, C4 |
| `/aquila-adr` · `/aquila-c4` · `/aquila-guideline` | Decisions, architecture diagrams, multi-ticket tracks |
| `/aquila-test-comment` | "How to test" steps for QA |
| `/aquila-audit` · `/aquila-deep-audit` | Method adoption audit · deep product audit (security, contracts, errors…) |
| `/aquila-config` · `/aquila-doctor` | Change settings · diagnose and fix the install |

### CLI

`npx -y aquila-python-ai@latest <command>` the first time, then `node .aquila/bin/aquila.mjs <command>`:

| Command | What it does |
|---|---|
| `init [flags]` | Install: config, templates, `.aquila/` (with the CLI), adapters, CI workflow, hooks |
| `sync` | Regenerate `.aquila/`, routers, settings and CI from `aquila.json` |
| `check [--ready] [--verbose]` | Schema, links, budgets, drift, hooks/CI location · strict local readiness |
| `gate <pre-commit\|pre-push\|ci>` | Run a phase's gates; prints only failures |
| `doctor` | Installation diagnostics |
| `lint [rules\|matrix] [--fix] [--baseline]` | ruff at the configured level · rule status · fixes · legacy baseline (`# noqa`) |
| `tokens [paths…]` | Estimate tokens to read a scope |

`init` flags: `--lang=en|pt-BR|pt-PT` · `--tools=copilot,claude,codex` · `--token-limit=<n>|none` ·
`--mode=local|team` · `--lint=off|standard|high` · `--pr-max-files=<n>` · `--code-lang=…` (default: detected) ·
`--hooks=dispatcher`. Every command takes `--help`.

### Claude Code plugin

```bash
claude plugin marketplace add ./.aquila
claude plugin install aquila@aquila-python-ai --scope local
```

(`--scope project` in team mode.) `doctor` reminds you if it's missing.

## `local` vs `team` mode

| | `local` | `team` |
|---|---|---|
| `.aquila/`, docs, config, CI | versioned | versioned |
| Routers (`AGENTS.md`, `CLAUDE.md`, Copilot) and settings | generated per machine | versioned — cloud agents and AI PR review get them |
| New teammate | `node .aquila/bin/aquila.mjs init` | same (hooks are per clone) |

<!-- aquila-monorepo:start -->
## Monorepo / project in a subfolder

aquila-python-ai works when the Python project is not the repository root (`repo/backend`, `repo/services/api`…) and
next to the other aquila packages (e.g. `repo/backend` with aquila-python-ai + `repo/frontend` with aquila-react-ai). Run
`npx -y aquila-python-ai@latest init` **inside the project folder**; everything git, GitHub and Copilot read is written at
the repository root:

```text
repo/
├── .aquila-hooks/            ← one hook dispatcher for the whole repo (core.hooksPath = .aquila-hooks)
│   ├── pre-commit  pre-push  ← same bytes in every aquila package, versioned 100755
│   └── projects              ← "aquila-python-ai backend" / "aquila-react-ai frontend" — one line per project
├── .github/
│   ├── workflows/aquila-gates-backend.yml       ← per project: working-directory, paths: backend/**
│   └── instructions/
│       ├── aquila-backend.instructions.md ← Copilot rules scoped to backend/** (applyTo, generated)
│       └── backend-<area>.instructions.md ← per-folder rules from /aquila-docs, applyTo: 'backend/src/<area>/**'
├── backend/                  ← Python + aquila-python-ai (.aquila/ with the CLI in .aquila/bin, docs/, AGENTS.md…)
└── frontend/                 ← React + aquila-react-ai (node_modules)
```

- **Hooks:** a repository has one `core.hooksPath`, so every aquila package writes the same dispatcher
  (`# aquila-hooks v3`; a package never downgrades a newer one). On `pre-commit` it runs `<package> gate
  pre-commit` only in projects with staged files; on `pre-push`, only in projects touched by the pushed commits.
  A Python project is run with its vendored `.aquila/bin/aquila.mjs`; a Node one from its `node_modules`.
- **pre-commit framework:** it owns `.git/hooks`, so `init` leaves it in place; add `.aquila-hooks/pre-commit`
  (and `pre-push`) as `repo: local` hooks in `.pre-commit-config.yaml` — `/aquila-init` writes the snippet.
- **Executable bit:** `init` records the hooks as `100755` in the index (Windows does not); `check` fails when
  they are versioned `100644`, which Linux/macOS clones would never run.
- **CI:** GitHub reads `.github/workflows` only at the root: each project gets `aquila-gates-<folder>.yml`
  there, with setup-node (for the aquila CLI), setup-python (`ci.python-version`), setup-uv when the project
  uses uv, and the install command of its package manager. Tests that need a database? Declare `ci.services`
  (e.g. `postgres:16`) and `ci.env`. Already have a pipeline? `ci.workflow: false` — `doctor` prints the two
  steps to add to it.
- **Done ≠ CI:** `done.gates` lists what the agent must leave green, independent of `hooks.ci`.
- **Per-folder rules:** Copilot reads `.github/instructions/` only at the root, so `/aquila-docs` writes them
  there as `<folder>-<area>.instructions.md` with `applyTo` prefixed by the folder; `check` counts them for
  coverage and budget.
- **Claude Code:** each project enables its own plugin in its `.claude/settings.json` (team mode): open the
  session in the project folder and Claude Code offers it; `doctor` prints the manual install command.
- **Verify:** `node .aquila/bin/aquila.mjs doctor` (subfolder, dispatcher, registered projects, vendored CLI, workflow) and
  `node .aquila/bin/aquila.mjs check` (fails when hooks or the workflow sit where git/GitHub never read them).

Upgrading: upgrade **all** aquila packages of the repository to the same minor (`npx -y aquila-python-ai@latest sync` here,
`npm i -D <pkg>@latest` in the Node projects), then run `init` in each project and commit `.aquila/`,
`.aquila-hooks/` and the workflows.
<!-- aquila-monorepo:end -->

<!-- aquila-legacy:start -->
## Adopting in a legacy project

`init` reads what the project already has before proposing anything:

- **Gates:** each tool the project declares (pyproject.toml, requirements, setup.cfg, Pipfile) or configures
  (`[tool.ruff]`, `pytest.ini`, `mypy.ini`…) becomes a check-only gate — `ruff format --check`, never a command
  that rewrites files mid-commit — run through the project's runner (`uv run`, `poetry run`, `pdm run`,
  `pipenv run`).
- **CI:** the install command comes from the package manager (`uv sync --frozen`, `poetry install`,
  `pip install -r requirements.txt -r requirements-dev.txt`, `pip install -e ".[dev]"`…) and the Python version
  from `.python-version` / `requires-python`.
- **Coverage:** the threshold already in `[tool.coverage.report] fail_under` / `.coveragerc` /
  `--cov-fail-under` is used, not aquila's default. With a `coverage` gate that is the test command plus `--cov`,
  CI does not also run `test` (the suite would run twice).
- **Language:** the identifiers' language is detected (`language.code`; `--code-lang=…` to choose), and
  `--lang=pt-BR|pt-PT` writes the `docs/` indexes in that language.
- **Lint engine:** ruff, from the project's virtualenv or the `PATH` — no plugins to install. Without it the
  `lint-aquila` gate waits in `lint.pending` until it is added as a dev dependency.

Then, so existing violations don't block every commit:

```sh
node .aquila/bin/aquila.mjs lint --baseline   # ruff --add-noqa: today's violations get a `# noqa: <code>` — commit the diff
```

From then on `lint-aquila` fails only on **new** violations; remove the comments as the code is fixed. A catalog
rule that clashes with the project is turned off per code instead of lowering the whole level:

```json
"lint": { "level": "high", "overrides": { "PTH": "off", "PLR0913": "off" } }
```

`lint-aquila` runs `ruff check --isolated` with the catalog's codes, so the project's own ruff configuration is
never changed nor read by it; the project's `ruff check` stays its own `lint` gate.

### Standing instructions and the definition of done

A standing instruction like "commit after every change" goes in `workflow.autoCommit`: `true` or `"commit"`
(commit, push only when asked) or `"commit+push"`, so the generated `AGENTS.md` doesn't contradict it. Gates the
agent must leave green but that only your own pipeline runs (e.g. tests that need Postgres) go in `done.gates`:
`doctor` no longer reports them as "never runs".
<!-- aquila-legacy:end -->

## Updating

```bash
npx -y aquila-python-ai@latest sync
node .aquila/bin/aquila.mjs check
```

`sync` refreshes `.aquila/` (method and CLI); review and commit the diff. CI fails if `.aquila/` drifts, so the
team always runs the same method.

## Requirements and limits

Node ≥ 22 (only for the aquila CLI), Git, a Python project (pyproject.toml, setup.py/setup.cfg or requirements.txt). Zero runtime dependencies; the project's Python code is never imported or run by the CLI (it reads the
manifests as text and runs only the gates you configure). aquila-python-ai guides and automates checks; it does not
guarantee defect-free code or that every model obeys every rule — that's why the human checkpoint and the gates
exist.

## Contributing

See [`AGENTS.md`](AGENTS.md) and [`core/contributing.md`](core/contributing.md). Tests: `npm test` (the real-ruff
test runs when `ruff` is on the PATH). Releases: push a `vX.Y.Z` tag matching `package.json` and
`.claude-plugin/plugin.json`; the release workflow publishes to npm.

## License

[MIT](LICENSE) © Aquila Zimbrao
