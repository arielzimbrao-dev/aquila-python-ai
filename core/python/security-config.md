# Python — configuration, security and operations

Reference for [`../python.md`](../python.md) §2. Project rules win.

## Configuration

- One settings module/object, built once at startup from the environment (and optional files), **validated**
  (types, required keys) so a bad deploy fails at boot, not at the first request. pydantic-settings, environs,
  dynaconf or a plain dataclass — the project's choice.
- `os.environ`/`os.getenv` only there (`lint.options.configPaths`); everything else receives the settings
  object (or the values it needs) as a parameter. Tests build their own settings instead of patching env.
- `.env` files are for local development only and stay out of git; commit a `.env.example` without values.
- No defaults for secrets: a missing secret is a startup error, never an empty string.

## Secrets and data

- Secrets never in code, test fixtures, logs, exception messages or URLs (query strings end up in logs).
- `secrets` module for tokens (`secrets.token_urlsafe()`), never `random`; `hmac.compare_digest` to compare
  them.
- Passwords: a dedicated hasher (argon2-cffi, bcrypt, or the framework's) — never plain `hashlib`.
- Personal data: log ids, not values; redact in the logging layer when the project has one.

## Untrusted input

- `subprocess.run([...], check=True, timeout=…)` with an argument list. `shell=True` only with constant
  strings; never interpolate input into a shell command.
- No `eval`, `exec`, `pickle.loads`, `marshal`, `shelve` on data from outside; `yaml.safe_load` only;
  `json` for interchange. `xml` from outside → `defusedxml`.
- SQL with bound parameters (`cursor.execute("… WHERE id = %s", (id,))` / ORM). Never f-strings or `%` into
  SQL.
- Paths from input: resolve and check they stay inside the allowed root
  (`Path(base, name).resolve().is_relative_to(base)`, 3.9+); `tempfile` (`TemporaryDirectory`,
  `NamedTemporaryFile`), never `mktemp` or fixed `/tmp/x` names.
- Archives (`tarfile`, `zipfile`) from outside: validate members (3.12+: `tarfile` `filter="data"`).

## Network

- Every HTTP call has a `timeout` (requests/httpx); TLS verification stays on (`verify=True`); retries are
  bounded with backoff and only for idempotent requests.
- Reuse clients/sessions (connection pooling) created at the entry point and passed in; close them on shutdown.

## Operations

- Logging configured once at the entry point (level from settings, JSON in production when the project ships
  logs to a collector); libraries only `getLogger(__name__)`.
- Graceful shutdown for long-running processes: handle `SIGTERM`, stop accepting work, finish or requeue
  in-flight jobs, close clients.
- Health/readiness endpoints or checks for services; a CLI exits non-zero on failure (`sys.exit(1)` from
  `main()`, never from library code).
- Dependency audit: `pip-audit` (or the project's scanner) in CI when the project uses one; a vulnerable pin is
  a finding, not something to silence.
