# Code quality (lint)

Single catalog: [`../lint/rules.json`](../lint/rules.json). Each rule is a principle + the equivalent
Sonar rule when there is one (a reference anchor) + its local **ruff** enforcement (rule codes) when one exists.

## Levels (`docs/ai/aquila.json` → `lint.level`)

- **`off`** — no aquila-python-ai lint gate and no rules in the agents' context. The project's own lint (if any)
  stays in `gates`.
- **`standard`** (default) — basic, low-noise rules: pyflakes (undefined names, unused imports/variables),
  unused arguments, no `print`/debugger, `is None` comparisons, no bare/blind `except`, no silenced
  exceptions, `raise … from`, no mutable defaults, no wildcard imports, complexity ≤ 15, the security basics
  (eval/exec, `shell=True`, unsafe YAML/pickle, SQL built from strings, hard-coded secrets, weak hashes), no
  explicit `Any`, env only in the settings/config module, tests with asserts and no skips.
- **`high`** — `standard` + annotated public functions, bugbear, simplifications and early returns, modern
  syntax for the target version (pyupgrade), `pathlib`, timezone-aware datetimes, lazy logging, idiomatic
  pytest, no commented-out code, functions ≤ 5 parameters / 50 statements / 12 branches.

## How it enters the work

- **AI writing code**: the generated `AGENTS.md` states the level; the rules in compact text come from
  `node .aquila/bin/aquila.mjs lint rules` (only those of the level). `aquila-implement` writes compliant code from the start.
- **Quality analysis**: `aquila-review` checks the diff against the level's rules, including those marked
  "(review)" (no local rule: env only in config, tests with asserts, no skips).
- **Gate**: `node .aquila/bin/aquila.mjs lint` (gate `lint-aquila` in pre-push and CI) runs
  `ruff check --isolated --select <the level's codes>` over `srcDirs` and `testDirs`. `--isolated` keeps the
  project's own ruff config (its `select`/`ignore`) from widening or hiding aquila's rules; the project's own
  `ruff check` stays its own `lint` gate. ruff is found in `.venv`/`venv` or on the `PATH`; missing →
  `lint.pending`.
- `--target-version` follows `ci.python-version` (detected from `.python-version` / `requires-python`), so
  pyupgrade never proposes syntax newer than the project supports.

## Per-project options

- `lint.overrides` — `{ "<ruff code>": "off" }` drops a catalog code for this project (ruff has no severities:
  other values are ignored). Prefer it to `# noqa` everywhere.
- `lint.testGlobs` — test files (default: `testDirs` plus `**/tests/**`, `test_*.py`, `*_test.py`, `tests.py`,
  `conftest.py`): `print`, unused arguments (fixtures) and missing annotations are allowed there.
- `lint.options.configPaths` — where environment variables may be read (review rule; default
  `**/settings.py`, `**/settings/**`, `**/config.py`, `**/config/**`, `**/conf.py`, `**/__main__.py`).
- Migrations (`**/migrations/**`) are excluded from every catalog rule: they are generated.
- `# noqa: <code>` on a line works as usual (ruff honors it in `--isolated` mode).

## Adopting in a legacy project

`node .aquila/bin/aquila.mjs lint --baseline` runs `ruff --add-noqa`: every current violation gets a `# noqa: <code>` comment, so
only **new** ones fail. Commit the diff; remove the comments as the code is fixed. `--fix` applies ruff's safe
fixes (not together with `--baseline`).

## Catalog capability vs. effective enforcement

| Engine | What CI can block | What still requires review |
|---|---|---|
| ruff | Every rule code in `enforce.ruff` (all built into ruff: no plugins to install) | Principles without a code, semantic equivalence with Sonar, unanalyzed scopes |

```bash
node .aquila/bin/aquila.mjs lint matrix --level=high
```

This shows **capability**, not execution; `lint rules` shows whether the engine is installed on this machine.
A configured code does not prove the files were analyzed: only running `lint`/`gate ci` shows the result.
aquila-python-ai does not check Sonar's remote quality gate here.

## Domain rules

Project-specific rules (layer direction, import boundaries, reserved names) belong in the project's own lint
(e.g. ruff `flake8-tidy-imports` banned-api, import-linter) and in `.github/instructions/`, not in the catalog.

## Adding a rule

An entry in `lint/rules.json` (`id`, `level`, `sonar`, `title`, `why`, `enforce.ruff`: `[{ "rule": "<code>",
"tests": false?, "settings": {}? }]`) + test; the `high` level is never more permissive than `standard`.
Changing a rule's level is visible to projects → note in the [`CHANGELOG`](../CHANGELOG.md).
