---
name: aquila-init
description: >-
  Prepares the project for its first plan: takes the existing repository into account, asks language, tools, tokens, mode and lint; sets up docs, CI, hooks and agents and validates the gates. Use for "install aquila-python-ai", "/aquila-init".
model: sonnet
disable-model-invocation: true
---

# aquila-init — initial setup

Main entry command: when it finishes, the dev can ask for `/aquila-plan` without any further setup or
documentation step. The CLI does the deterministic part; this skill interprets the repository,
confirms decisions and completes the setup. Never mistake copied templates for filled-in docs.
If `/aquila-init` is not registered yet, the request "follow `.aquila/skills/aquila-init/SKILL.md`"
starts this same procedure; it does not require installing the plugin or agent settings first.

## 1. Inventory before changing anything

Work at the project root. Confirm `node --version` (>= 22: only the aquila CLI needs it, the project needs
no `package.json`), the Python version the project targets, the Git state, whether `.aquila/bin/aquila.mjs`
and `docs/ai/aquila.json` exist and whether the project's virtualenv is installed (`.venv`, `uv sync`,
`poetry install`…). The first install runs from npm: `npx -y aquila-python-ai@latest init …` (§3); it vendors the CLI in
`.aquila/bin`, and from then on every command is `node .aquila/bin/aquila.mjs` (pinned to the `.aquila/` version, offline). Do not
proceed with incomplete files.

Inventory by metadata first; open only the files that back the configuration:

- manifests and lockfiles (`pyproject.toml`, `requirements*.txt`, `setup.cfg`, `uv.lock`, `poetry.lock`…), task
  runners (`tox.ini`, `noxfile.py`, `Makefile`, `[tool.poe]`/`[tool.taskipy]`), source/test folders and the
  Python version (`.python-version`, `requires-python`, Dockerfile);
- existing documentation, decisions and diagrams, even outside `docs/`;
- CI workflows, their commands and branches, `core.hooksPath` and existing hooks (the pre-commit framework's
  `.pre-commit-config.yaml`, Husky in a mixed repo…);
- routers/instructions/agents and tool settings, including ones already committed;
- aquila-python-ai configuration and local options, if present.

Preserve local changes and team content. Existing configuration is the baseline, not a reason to start
over; in a fresh clone, reuse valid docs and decisions and prepare only what is missing.
Stack change or conflict with the configuration → show the difference and confirm before replacing.

## 2. Confirm choices with context

Ask **one single question** covering the six choices below, in the dev's preferred language. Show the
current value (if any), the recommendation and the practical effect; accept "keep" or "use the
recommended". Do not offer closed configuration bundles. Ask follow-up questions only for decisions or
commands the repository cannot confirm.

| Option | Recommendation for a new project | What it changes |
|---|---|---|
| Language | `en` (`pt-BR`/`pt-PT` if that is the team's) | conversation and docs; code stays in English |
| Tools | `copilot,claude,codex`, trimmed to what the team uses | which agents, skills and settings to prepare |
| Monthly token limit | `none` or a positive number | personal alert; outside git, does not measure real usage |
| Mode | `local`; recommend `team` if there are cloud agents/AI PR review or routers already shared | `local`: each dev generates their own adapters; `team`: committed routers/settings reach teammates and the cloud |
| Lint | `standard`; `off` or `high` if chosen | aquila-python-ai rules off, base or extra; enforcement depends on ruff being installed (in the venv or on the PATH) |
| Max PR size | `30` changed files | above it agents propose splitting into incremental branches/PRs ([workflow §5](../../core/workflow.md)) |

In both modes, docs, configuration and CI are shared. Hooks are local to each clone: **even in
`team`, every dev runs the CLI `init`**. The Claude plugin also needs a per-machine install;
shared settings do not install it. Details and transitions:
[`README.md` § Local vs team mode](https://github.com/arielzimbrao-dev/aquila-python-ai#local-vs-team-mode).

## 3. Install and integrate with what exists

```bash
npx -y aquila-python-ai@latest init --lang=<language> --tools=<list> --token-limit=<limit|none> --mode=<local|team> --lint=<off|standard|high> --pr-max-files=<n>
```

When `.aquila/bin/aquila.mjs` already exists (re-init, a teammate's clone), use `node .aquila/bin/aquila.mjs init …` instead: the
version stays the one committed in `.aquila/`. Upgrading is a decision: `npx -y aquila-python-ai@latest sync`, then
commit `.aquila/`.

Use the confirmed answers. The CLI creates missing configuration, copies templates without overwriting,
generates adapters/settings, sets `core.hooksPath` to the shared `.aquila-hooks/` dispatcher at the repository
root and generates the CI workflow (in a monorepo subfolder: at the repository root, one per project). Then interpret every
`!` and `✗`:

1. **Gates and runtimes:** compare detection with the tools the project really runs (pytest/unittest, ruff,
   flake8, black, mypy/pyright, coverage; tox/nox/Makefile targets; the runner: `uv run`, `poetry run`…).
   A gate the CI image cannot run (a tool not in the dev dependencies) is a blocker to resolve, not to hide. Fill `gates`, `hooks` and `ci` without inventing commands. Without suitable checks,
   the setup stays incomplete.
2. **CI:** `.github/workflows/aquila-gates.yml` (from a subfolder: `aquila-gates-<folder>.yml` at the repository
   root, with `working-directory` and `paths`) is self-contained (checkout, setup-node for the aquila CLI,
   setup-python with `ci.python-version`, setup-uv when the project uses uv, install,
   `node .aquila/bin/aquila.mjs check`, `node .aquila/bin/aquila.mjs gate ci`) and derives from `aquila.json → ci`. Keep existing
   jobs, branches, permissions and deploy; avoid duplicate checks and do not overwrite a manually edited
   workflow. Confirm the integration with the dev on conflict. Do not declare remote CI green just
   because the file exists.
3. **Hooks:** the repository has one `core.hooksPath`: the `.aquila-hooks/` dispatcher, shared with
   the other aquila projects in the same repository (e.g. a React frontend with aquila-react-ai; registry
   `.aquila-hooks/projects`; commit both). The dispatcher runs this project's gates with the vendored
   `.aquila/bin/aquila.mjs`. The **pre-commit framework** installs `.git/hooks/pre-commit`, so `init` does not
   take over: add aquila as a local hook in `.pre-commit-config.yaml` (`repo: local`, `id: aquila`,
   `entry: .aquila-hooks/pre-commit`, `language: system`, `pass_filenames: false`, `always_run: true`, and a
   `pre-push` one with `stages: [pre-push]`), preserving the existing hooks without duplicating checks.
   Same for Husky or another manager: call `.aquila-hooks/pre-commit` and `.aquila-hooks/pre-push "$@"` from it.
   Do not replace the manager.
4. **Agents:** check routers, existing specific rules and settings for each chosen tool.
   In `local`, committed routers are not replaced: resolve the warning with the dev (e.g. choose
   `team`); do not ignore the missing method. Never remove files from the Git index automatically.
5. **Lint and plugins:** resolve `lint.pending` with the dev; do not describe it as active enforcement.
   ruff missing → confirm adding it as a dev dependency with the project's manager (`uv add --dev ruff`,
   `poetry add --group dev ruff`, the dev requirements file), then `node .aquila/bin/aquila.mjs sync`.
   For Claude, run `claude plugin marketplace add ./.aquila` and
   `claude plugin install aquila@aquila-python-ai --scope local` (`--scope project` in `team`) and verify the
   install. For a tool unavailable on this machine, state what you did not verify.

## 4. Document within init

Before reading the code in depth, follow the usage warning in
[`core/tokens.md`](../../core/tokens.md). **Run the [`aquila-docs`](../aquila-docs/SKILL.md) procedure
as part of this install, without asking the dev for another command**: incorporate existing docs,
fill/update `CONTEXT.md`, real golden files, per-area instructions, C4 and indexes from the code. Do not
duplicate the generation rules here.

In an already prepared project, confirm the facts and update only the drift; do not rewrite valid docs.
In a repo without code, record that state and what does not apply yet; never invent layers,
invariants or golden files. Show conflicts and "to confirm" facts for the dev to validate, especially
those affecting the first plan. Do not create ADRs for decisions the team has not made.

## 5. Validate the final state

After the docs and resolving integrations, run:

```bash
node .aquila/bin/aquila.mjs sync
node .aquila/bin/aquila.mjs doctor
node .aquila/bin/aquila.mjs check
node .aquila/bin/aquila.mjs check --ready
node .aquila/bin/aquila.mjs gate ci
```

`doctor` is diagnostic and can exit 0 with `✗`; `check` can pass with unfilled templates.
`check --ready` is strict and local: it fails on missing/empty/template essential docs, empty gates,
pending lint or unresolved configured integrations. It does not run gates nor prove doc facts or
remote CI. If a selected tool is unavailable on this machine, record the blocker; do not remove it from
the configuration just to pass. CI keeps using plain `check`, without requiring local agent installs
on the runner.
Read the results, not just exit codes. Confirm useful docs, links and budgets, adapters in sync,
hooks actually wired and gates defined/executed. Check the diff and that no team content was lost.
Gates needing unavailable services/credentials or pre-existing failures → show the blocker; do not
disable them to get green. Distinguish local gate runs from remote workflow runs.

## 6. Close with readiness or blockers

Summarize choices, what was reused/created/changed, checks run and files to commit
(`.aquila/` including `bin/`, `.aquila-hooks/`, `docs/`, per-area instructions, CI, manifest and lockfile if a
dev dependency was added; routers/settings in `team`).
Ask the dev to review the docs and the diff, without committing.

- **Ready for the first plan:** contextualized docs, required decisions confirmed, agents and
  integrations prepared and applicable validations green → next command **`/aquila-plan <request>`**.
- **Incomplete setup:** list each blocker, evidence, action and owner; do not declare ready with
  templates, missing gates, pending lint or unresolved integrations.

`/aquila-docs` remains available for doc maintenance, `/aquila-config` to change choices and
`/aquila-audit` for a broader assessment. None is a mandatory manual step after this init.
