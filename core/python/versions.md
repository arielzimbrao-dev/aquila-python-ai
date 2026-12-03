# Python — what each version allows

Reference for [`../python.md`](../python.md) §1. Use only what the **lowest** supported version has
(`requires-python`). Before relying on something not listed here, read that version's "What's New"
(<https://docs.python.org/3/whatsnew/>). Support windows: <https://devguide.python.org/versions/>.

| Version | Status (late 2026) | Use from this version on |
|---|---|---|
| 3.9 and older | end of life | — migrate; nothing new targets them |
| 3.10 | end of life since Oct 2026 | `match`/`case`; `X \| Y` unions in annotations and `isinstance`; `ParamSpec`, `TypeAlias`, `TypeGuard`; parenthesized context managers; `zip(strict=True)`; `dataclass(slots=True, kw_only=True)` |
| 3.11 | security fixes | exception groups and `except*`; `asyncio.TaskGroup` and `asyncio.timeout()`; `tomllib`; `typing.Self`, `LiteralString`, `Required`/`NotRequired`, `assert_never`; `enum.StrEnum`; `datetime.UTC`; error locations in tracebacks; ~25% faster CPython |
| 3.12 | security fixes | PEP 695: `type Alias = …` and generics `def f[T](x: T)`, `class Box[T]`; PEP 701 f-strings (nested quotes, multi-line); `typing.override`; `itertools.batched`; `Path.walk()`; `distutils` removed; `tarfile` extraction `filter=` |
| 3.13 | bugfix | `warnings.deprecated` (PEP 702); `TypeIs` (PEP 742); TypeVar defaults (PEP 696); `ReadOnly` in `TypedDict` (PEP 705); `copy.replace()`; new interactive REPL; free-threaded build (`3.13t`) and JIT as **experimental**; removed "dead batteries" (`cgi`, `crypt`, `telnetlib`, `imghdr`, `pipes`, … — PEP 594) |
| 3.14 | bugfix | deferred evaluation of annotations (PEP 649/749: forward references without quotes; `annotationlib`); template strings `t"…"` (PEP 750); `except A, B:` without parentheses (PEP 758); `return`/`break`/`continue` in `finally` warn (PEP 765); `compression.zstd`; multiple interpreters (`concurrent.interpreters`); free-threaded build officially supported (still opt-in) |
| 3.15 | newest | read "What's New in 3.15" before using anything new; don't target it in a library yet |

## Rules

- **Libraries**: write for the lowest version of `requires-python`. `from __future__ import annotations` makes
  newer annotation syntax (`X | None`, `list[int]`) usable in annotations on 3.9 — but not at runtime
  (`isinstance`, pydantic/dataclass field evaluation), so check what the project already does.
- **Applications**: write for the single version in `.python-version` / the Docker image; keep CI on that version.
- Dropping a Python version is a breaking change for libraries (major or documented minor, per the project's
  policy); raising `requires-python` in passing is never part of an unrelated task.
- ruff's `--target-version` (aquila sets it from `ci.python-version`) and `UP` rules follow these limits; mypy
  uses `python_version` from its config.
- Removed modules: anything from PEP 594 (3.13) and `distutils` (3.12) must come from a replacement package
  (`setuptools`, `legacy-cgi`, …), never by pinning an old interpreter.
- Deprecation warnings in the test run are tomorrow's breakages: run tests with `-W error::DeprecationWarning`
  when the project does, and fix them when touched.
