# Python conventions

How agents write Python code under aquila-python-ai. Project rules win (`docs/ai/`, `.github/instructions/`,
golden files — [`golden-files.md`](golden-files.md)); this file is the default when the project is silent.
Open a reference file only for the area the task touches.

## 1. Version first

1. Read the targeted version: `.python-version`, else `requires-python` in `pyproject.toml` (or
   `python_requires` in `setup.cfg`). The generated `AGENTS.md` states it (`Python <3.x>`, refreshed by
   `node .aquila/bin/aquila.mjs sync`). A library supports the **lowest** version of its range; an application runs one version.
2. Apply the rules of that version from [`python/versions.md`](python/versions.md). Never use syntax or a
   stdlib API newer than the lowest supported version (`match` needs 3.10, `except*`/`tomllib` 3.11, `type X =`
   and PEP 695 generics 3.12, `warnings.deprecated` 3.13, t-strings 3.14). Upgrading Python is its own task.
3. Dependencies: the version the lockfile pins (`uv.lock`, `poetry.lock`, `requirements*.txt`) is what runs —
   read its API docs for that version, not the latest.

## 2. Checklist (default rules)

**Layout & modules** — [`python/architecture.md`](python/architecture.md)
- Follow the project's layout (`src/<package>/` or flat). Modules `snake_case.py`, classes `PascalCase`,
  constants `UPPER_SNAKE`; private names start with `_`. One responsibility per module.
- **No side effects at import time**: no I/O, network, env reads or heavy work at module level; wrap them in
  functions called from the entry point (`main()`, `__main__.py`, app factory).
- The public API is explicit: what `__init__.py` re-exports (and `__all__` when the project uses it). Absolute
  imports inside the package; no circular imports (extract the shared piece instead of importing late).
- Pass dependencies as parameters (clients, clock, settings); no hidden globals or singletons in business code.

**Types & data**
- Type hints on everything public; `X | None` (3.10+) or `Optional[X]` per the project's target. No `Any` where
  a real type exists; `Protocol` for duck-typed collaborators. Run the project's checker (mypy/pyright).
- Data: `@dataclass(frozen=True, slots=True)` for internal values; the project's choice (pydantic, attrs) at
  validation boundaries. Never mutable default arguments; `field(default_factory=list)`.
- Enums (`enum.Enum`/`StrEnum`) instead of magic strings; `Decimal` for money, never `float`.

**Errors & resources**
- Raise specific exceptions (a small hierarchy per package, rooted at `<Package>Error`); never `except:` or a
  silent `except Exception: pass`. Re-raise with `raise NewError(...) from err`.
- Resources with `with` (files, locks, connections, temp dirs); `contextlib` for your own.
- Logging: `logger = logging.getLogger(__name__)` per module, lazy args (`logger.info("x %s", v)`); libraries never
  configure logging nor `print`. Applications configure it once at the entry point.

**Packaging & tooling** — [`python/packaging.md`](python/packaging.md)
- `pyproject.toml` (PEP 621) is the source of metadata and tool config. Dependencies change in the manifest
  **and** the lockfile with the project's manager (uv, poetry, pdm, pip-tools) — never a bare `pip install`.
- Applications pin (lockfile); libraries declare ranges and never pin transitive dependencies.
- Entry points via `[project.scripts]`; CLI with the library the project already uses (argparse, click, typer).

**Config & security** — [`python/security-config.md`](python/security-config.md)
- Settings read env **once**, validated, in the settings/config module (`lint.options.configPaths`); the rest of
  the code receives a settings object. Secrets never in code, logs or exceptions.
- `subprocess.run([...], check=True)` with a list, never `shell=True` on input; `yaml.safe_load`; no `pickle`,
  `eval`, `exec` on untrusted data; SQL with bound parameters; HTTP with `timeout=` and TLS verification.

**Async** (when the project is async)
- `asyncio.run(main())` at the entry point only; `asyncio.TaskGroup` (3.11+) over bare `create_task`; never block
  the loop (no `time.sleep`, sync I/O or CPU loops in coroutines — `asyncio.to_thread`); every task awaited.

**Testing** — [`python/testing.md`](python/testing.md)
- pytest (or the project's `unittest`): one behavior per test, `parametrize` for cases, fixtures in
  `conftest.py`, `tmp_path`/`monkeypatch` instead of real paths and env. No network in unit tests.
- Tests come first (failing) per [`workflow.md`](workflow.md).

## 3. Review red flags

- Syntax or stdlib API newer than the lowest supported Python; a dependency added without the lockfile.
- I/O, env reads or network at import time; `print` in library code; logging configured inside a library.
- `except Exception:` that swallows, `except:` bare, lost cause (`raise X` inside `except` without `from`).
- Mutable default argument; `float` for money; naive `datetime.now()`/`utcnow()`.
- `shell=True`, `eval`/`exec`, `pickle`/`yaml.load` on input, SQL built with f-strings, `requests` without timeout.
- Test without an assert, real network/clock/filesystem in a unit test, `skip` without a reason.
