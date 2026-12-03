# Python — packaging, dependencies and tooling

Reference for [`../python.md`](../python.md) §2. The project's existing manager and files win.

## The manifest

- `pyproject.toml` is the source of truth: `[project]` metadata (PEP 621), `requires-python`, dependencies,
  optional extras, `[dependency-groups]` (PEP 735) or the manager's dev group, `[project.scripts]`, and the
  `[tool.*]` sections (ruff, mypy, pytest, coverage).
- `setup.py`/`setup.cfg` or `requirements*.txt` only in projects that already have them; don't migrate in
  passing (it is its own task, with an ADR if it changes how the team works).
- The build backend (`hatchling`, `setuptools`, `poetry-core`, `pdm-backend`, `uv_build`, `flit-core`) is the
  project's; don't switch it.

## Dependencies

| Manager (detected by) | Add a runtime dep | Add a dev dep | Run a tool |
|---|---|---|---|
| uv (`uv.lock`) | `uv add x` | `uv add --dev x` | `uv run pytest` |
| poetry (`poetry.lock`) | `poetry add x` | `poetry add --group dev x` | `poetry run pytest` |
| pdm (`pdm.lock`) | `pdm add x` | `pdm add -dG dev x` | `pdm run pytest` |
| pipenv (`Pipfile`) | `pipenv install x` | `pipenv install --dev x` | `pipenv run pytest` |
| pip + requirements | edit `requirements*.in`/`.txt` (pip-tools: `pip-compile`) | the dev requirements file | the activated venv |

- The gates in `docs/ai/aquila.json` already carry the runner (`uv run …`); use the same in hooks and CI.
- **Applications** pin everything through the lockfile and commit it. **Libraries** declare compatible ranges
  (`httpx>=0.27`) and never pin transitive dependencies; the lockfile (if any) is for the dev environment only.
- A new dependency is a decision: prefer the stdlib or what is already declared; check license, maintenance and
  size; never add one for a few lines of code.
- Lockfile changes are reviewed like code: an unexpected major bump or a new transitive package is a finding.

## Virtual environments

- One per project (`.venv/` at the root is what aquila-python-ai and most tools look for); never install into the system
  Python. `.venv/` is ignored by git.
- Tools run from the venv (`uv run`, `poetry run`, or the activated venv) so hooks and CI use the same versions.

## Versions and releases (libraries)

- Semantic versioning; a breaking change to the public API (removed name, changed signature, new required
  argument, changed exception) is a major bump with a changelog entry.
- Deprecate before removing: `warnings.warn(..., DeprecationWarning, stacklevel=2)` (or
  `@warnings.deprecated`, 3.13+) for at least one minor release.
- `py.typed` marker when the package ships type hints.

## Tool configuration

- ruff (lint + format), mypy/pyright, pytest and coverage configure under `[tool.*]` in `pyproject.toml` when the
  project does so; don't create a parallel config file for a tool already configured there.
- Check-only commands in gates (`ruff format --check`, `black --check`): a hook never rewrites files mid-commit.
- pre-commit framework (`.pre-commit-config.yaml`): keep it; add aquila's dispatcher as a `local` hook rather than
  replacing it (see `/aquila-init`).
