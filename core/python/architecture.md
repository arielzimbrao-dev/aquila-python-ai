# Python — architecture and modules

Reference for [`../python.md`](../python.md) §2. Project rules (`docs/ai/CONTEXT.md`, golden files) win.

## Layout

- **src layout** (`src/<package>/`, tests in `tests/`) is the default for libraries and new projects: the tests
  import the *installed* package, so a missing file in the build is caught. A flat layout (`<package>/` at the
  root) is fine when the project already uses it — never move between them in passing.
- One top-level package per distribution; subpackages by **domain/feature**, not by technical type, once the
  package grows past a handful of modules (`billing/`, `accounts/`, not `models/`, `utils/`, `helpers/`).
- `utils.py`/`helpers.py` that keep growing are a smell: each function goes to the module of the concept it
  serves.

## Layers (when the project has them)

| Layer | Holds | May import |
|---|---|---|
| Entry points | CLI (`__main__.py`, `[project.scripts]`), HTTP app factory, workers, jobs | everything below; wires dependencies |
| Services / domain | business rules, pure functions, value objects | domain only (no frameworks, no I/O clients) |
| Adapters | DB repositories, HTTP clients, queues, files, cloud SDKs | domain types; third-party clients |
| Settings | the settings object built from env/files | stdlib, the validation library |

- I/O happens at the edges: the domain receives data and returns data/decisions; adapters do the I/O. This is
  what makes the domain testable without mocks.
- Dependencies are **passed in** (function parameters, constructor arguments, an app factory). A module-level
  client created at import time is a hidden global: tests can't replace it and import order matters.

## Public API and imports

- The package's API is what `__init__.py` exposes (and `__all__` if the project uses it); everything else is
  internal — name it with a leading `_` or keep it in `_internal`/private modules.
- Absolute imports (`from mypkg.billing import invoice`); relative imports only where the project already
  prefers them. Never `from x import *`.
- A circular import means two modules share a concept: move it to a third module. Function-level imports
  are a last resort, with a comment why (or for heavy optional dependencies).
- Import order and grouping are the formatter's/linter's job (ruff `I`, isort) when the project configures it.

## Functions and classes

- Functions first; a class when there is state with behavior, or a protocol to implement. No class with only
  `__init__` and one method — that is a function.
- Keyword-only parameters (`def f(a, *, retries=3)`) for options; a boolean flag parameter usually means two
  functions.
- `@dataclass(frozen=True, slots=True)` for values; `NamedTuple` only for tuple compatibility; `TypedDict` for
  dict-shaped external data; pydantic/attrs per the project at validation boundaries.
- `Protocol` (structural typing) for collaborators instead of inheritance hierarchies; ABCs when the project
  already uses them.
- Properties for cheap derived values only; anything that does I/O is a method with a verb name.

## Errors

- One base exception per package (`class MyPkgError(Exception)`) and specific subclasses
  (`InvoiceNotFound(MyPkgError)`); callers catch what they can handle.
- Validate at the boundary and fail early with a clear message; inside, trust the types.
- Never return `None` to signal an error the caller must check; raise. `None` means "absent", documented in the
  annotation (`-> User | None`).
- `except` blocks catch the narrowest type, log once (where it is handled, not at every level) and re-raise with
  `from err` when translating.

## Concurrency

- Threads for blocking I/O (`concurrent.futures.ThreadPoolExecutor`), processes for CPU-bound work, `asyncio`
  only when the project is async end to end. Don't mix event loops; don't call `asyncio.run` inside a running loop.
- Shared mutable state between threads needs a lock or a queue; prefer passing messages.
- Free-threaded CPython (3.13t/3.14t) is opt-in: don't assume the GIL is gone unless the project targets it.
