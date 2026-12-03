# Python — testing

Reference for [`../python.md`](../python.md) §2 and the cases in [`../workflow.md`](../workflow.md) §2.
The project's framework (pytest or `unittest`) and its golden test files win.

## Layout

- Tests in `tests/` mirroring the package (`tests/billing/test_invoice.py` for `src/pkg/billing/invoice.py`);
  files `test_*.py`, functions `test_<behavior>` named after what they prove (`test_rejects_expired_token`).
- Shared fixtures in `conftest.py` at the narrowest folder that needs them; factories (factory_boy, plain
  builder functions) for test data instead of copy-pasted dicts.
- Unit tests run without network, real clock or files outside `tmp_path`; integration tests are marked
  (`@pytest.mark.integration`) or live in their own folder when the project separates them.

## pytest patterns

- Plain `assert` (pytest shows the values); one behavior per test; arrange → act → assert.
- Cases: `@pytest.mark.parametrize("value, expected", [...], ids=[...])` instead of loops in a test.
- Errors: `with pytest.raises(InvoiceNotFound, match="INV-42"):` around **one** statement; assert the exact type
  and message.
- Fixtures over setup methods; `yield` fixtures for teardown; scope wider than `function` only for expensive,
  read-only resources.
- Built-ins: `tmp_path` (files), `monkeypatch` (env, attributes), `capsys`/`caplog` (output and logs),
  `freezer`/`time-machine` when the project has them for the clock.
- Floats: `pytest.approx`; never `==` on computed floats.
- Async: the project's plugin (`pytest-asyncio`, `anyio`); await everything, no `asyncio.run` inside tests.

## Doubles

- Mock **at the boundary you own** (the adapter/client passed in), not deep inside third-party libraries.
  Prefer a fake (in-memory repository, a stub client) over a `MagicMock` for collaborators with behavior.
- `unittest.mock.patch` targets where the name is **looked up** (`pkg.service.requests`), not where it is
  defined. `autospec=True` so a wrong signature fails the test.
- Assert calls with exact arguments (`mock.assert_called_once_with(...)`), not just `called`.
- Never mock the unit under test; if a test needs many patches, the code needs its dependencies passed in.
- HTTP: `respx` (httpx) / `responses` (requests) or the project's choice; no real network in unit tests.

## Integration and coverage

- At least one test per changed flow through the real entry point (CLI via `main(argv)` or
  `subprocess`/`CliRunner`, the HTTP app's test client, the public function) with real files in `tmp_path` or a
  real test database when the project has one.
- Coverage from the project's command (`pytest --cov`, `coverage run -m pytest`); thresholds in
  `[tool.coverage.report] fail_under` are what CI enforces. Branch coverage (`--cov-branch`) when configured.
- `@pytest.mark.skip`/`xfail` only with a `reason=` pointing to an issue; never to get a gate green.

## Red flags

- Test without an assert, or asserting only that a mock was called.
- Time, randomness or ordering making a test flaky (`datetime.now()`, `set` iteration, dict order across
  processes) — inject the clock/seed.
- Tests that depend on execution order or on state left by another test.
- Snapshot/golden output updated without reading the diff.
