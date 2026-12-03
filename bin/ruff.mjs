// The ruff lint engine (Python packages): aquila's rules from lint/rules.json → `enforce.ruff`, run with
// `ruff check --isolated` so the project's own ruff config (its select/ignore) neither widens nor hides them;
// the project's lint stays its own gate. Entries: { rule: "<code or prefix>", tests?: false, settings?: {} }
//   tests: false  → ignored in test files (print in a test, unused fixture args…)
//   settings      → `--config "<key> = <value>"` (e.g. lint.mccabe.max-complexity)
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** Test files when lint.testGlobs is not set (pytest and unittest discovery names). */
export const TEST_GLOBS = ['**/tests/**', '**/test_*.py', '**/*_test.py', '**/tests.py', '**/conftest.py'];

/** ruff as the project resolves it: its virtualenv first, then PATH; null when absent. */
export function ruffBin(root) {
  for (const venv of ['.venv', 'venv'])
    for (const rel of ['bin/ruff', 'Scripts/ruff.exe']) if (existsSync(join(root, venv, rel))) return join(root, venv, rel);
  const r = spawnSync('ruff', ['--version'], { encoding: 'utf8', timeout: 15000 });
  return r.status === 0 ? 'ruff' : null;
}

export const ruffMissing = (root) =>
  ruffBin(root)
    ? null
    : 'ruff is not installed in the project — pip install ruff (or uv add --dev ruff / poetry add --group dev ruff), or lint.level = off';

/** TOML value for a --config override (strings, numbers, booleans and arrays of them: JSON is valid TOML there). */
const toml = (value) => JSON.stringify(value);

/** `ruff check` arguments for the level's rules (`rules`: catalog entries of the level). */
export function ruffArgs(rules, cfg, dirs, opts = {}) {
  const entries = rules.flatMap((r) => r.enforce?.ruff ?? []);
  const select = [...new Set(entries.map((e) => e.rule))];
  // lint.overrides: ruff has no severities, so only "off" (or 0) applies.
  const ignore = Object.entries(cfg.lint?.overrides ?? {})
    .filter(([, v]) => v === 'off' || v === 0)
    .map(([code]) => code);
  const tests = cfg.lint?.testGlobs ?? [...(cfg.testDirs ?? []).map((d) => `${d}/**`), ...TEST_GLOBS];
  const notInTests = [...new Set(entries.filter((e) => e.tests === false).map((e) => e.rule))];
  // Migrations are generated: none of aquila's rules apply there.
  const perFile = [['**/migrations/**', ['ALL']], ...(notInTests.length ? tests.map((g) => [g, notInTests]) : [])];
  const settings = Object.assign({}, ...entries.map((e) => e.settings ?? {}));
  const target = /^3\.(\d+)$/.exec(String(cfg.ci?.['python-version'] ?? ''))?.[1];
  return [
    'check',
    '--isolated',
    '--output-format=concise',
    `--select=${select.join(',')}`,
    ...(ignore.length ? [`--ignore=${ignore.join(',')}`] : []),
    '--config',
    `lint.per-file-ignores = { ${perFile.map(([g, codes]) => `${toml(g)} = ${toml(codes)}`).join(', ')} }`,
    ...Object.entries(settings).flatMap(([key, value]) => ['--config', `${key} = ${toml(value)}`]),
    ...(target ? [`--target-version=py3${target}`] : []),
    ...(opts.fix ? ['--fix'] : []),
    ...(opts.baseline ? ['--add-noqa'] : []),
    ...dirs,
  ];
}

/** Runs the gate; returns the exit code. */
export function runRuff(root, rules, cfg, dirs, opts) {
  if (opts.fix && opts.baseline) {
    console.error('✗ lint: --fix and --baseline do not combine with ruff (fix first, then record the rest)');
    return 1;
  }
  const result = spawnSync(ruffBin(root), ruffArgs(rules, cfg, dirs, opts), { cwd: root, stdio: 'inherit' });
  if (result.error) console.error(`✗ ruff: ${result.error.message}`);
  else if (result.signal) console.error(`✗ ruff: killed by ${result.signal}`);
  else if (opts.baseline && result.status === 0)
    console.log('✓ current violations recorded as `# noqa` comments (ruff --add-noqa) — commit them; from now on only new ones fail');
  return result.status ?? 1;
}
