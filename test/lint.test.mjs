// The ruff engine: catalog integrity, the arguments the gate passes to ruff, the pending engine and the
// lint-aquila gate (run by the vendored CLI). Real ruff runs in lint-real-ruff.test.mjs.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { test } from 'node:test';
import { lintRules } from '../bin/lint.mjs';
import { PROFILE } from '../bin/profile.mjs';
import { ruffArgs, TEST_GLOBS } from '../bin/ruff.mjs';
import { aquilaWithEnv, cleanup, editConfig, PKG, project, readIn } from './helpers.mjs';

/** A PATH with only node and git, so this machine's ruff (if any) is not found: only the project's venv counts. */
const gitDir = (process.env.PATH ?? '')
  .split(delimiter)
  .find((d) => d && ['git', 'git.exe'].some((g) => existsSync(join(d, g))));
const NO_RUFF = { PATH: [dirname(process.execPath), gitDir].filter(Boolean).join(delimiter) };
const aquila = (root, ...args) => aquilaWithEnv(root, NO_RUFF, ...args);

const catalog = JSON.parse(readFileSync(join(PKG, 'lint', 'rules.json'), 'utf8')).rules;
const codes = (level) => new Set(lintRules(level).flatMap((r) => (r.enforce?.ruff ?? []).map((e) => e.rule)));
/** A ruff executable the CLI finds in the project's venv (existence is what `missingTool` checks). */
const fakeRuff = (root) => {
  for (const rel of ['.venv/bin/ruff', '.venv/Scripts/ruff.exe']) {
    mkdirSync(join(root, rel, '..'), { recursive: true });
    writeFileSync(join(root, rel), '');
  }
};

test('catalog: unique ids, known levels, ruff codes only, high ⊇ standard and never more permissive', () => {
  const ids = catalog.map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const rule of catalog) {
    assert.ok(['standard', 'high'].includes(rule.level), rule.id);
    assert.ok(rule.title && rule.why, rule.id);
    assert.deepEqual(Object.keys(rule.enforce ?? {}).filter((e) => e !== 'ruff'), [], `${rule.id}: ruff only`);
    for (const e of rule.enforce?.ruff ?? []) assert.match(e.rule, /^[A-Z]+\d*$/, `${rule.id}: ${e.rule}`);
  }
  const standard = codes('standard');
  const high = codes('high');
  for (const code of standard) assert.ok(high.has(code), code);
  assert.equal(lintRules('off').length, 0);
  assert.ok(lintRules('high').length > lintRules('standard').length);
});

test('ruffArgs: isolated, the level codes, tests and migrations ignores, settings, target version, overrides', () => {
  const cfg = {
    testDirs: ['tests'],
    ci: { 'python-version': '3.11' },
    lint: { overrides: { PTH: 'off', B006: ['error'] } },
  };
  const args = ruffArgs(lintRules('high'), cfg, ['src', 'tests'], {});
  assert.equal(args[0], 'check');
  assert.ok(args.includes('--isolated'), 'the project ruff config neither widens nor hides the catalog');
  const select = args.find((a) => a.startsWith('--select=')).slice('--select='.length).split(',');
  assert.deepEqual(new Set(select), codes('high'));
  assert.ok(args.includes('--ignore=PTH'), 'only "off" applies (ruff has no severities)');
  assert.ok(args.includes('--target-version=py311'));
  const perFile = args[args.indexOf('--config') + 1];
  assert.match(perFile, /^lint\.per-file-ignores = \{ "\*\*\/migrations\/\*\*" = \["ALL"\]/);
  for (const glob of ['tests/**', ...TEST_GLOBS]) assert.ok(perFile.includes(`"${glob}" = [`), glob);
  assert.match(perFile, /"T20"/, 'print allowed in tests');
  assert.doesNotMatch(perFile, /"F"/, 'pyflakes still applies to tests');
  assert.ok(args.includes('lint.mccabe.max-complexity = 15'));
  assert.ok(args.includes('lint.pylint.max-args = 5'));
  assert.deepEqual(args.slice(-2), ['src', 'tests']);
  const fix = ruffArgs(lintRules('standard'), { lint: { testGlobs: ['spec/**'] } }, ['.'], { fix: true });
  assert.ok(fix.includes('--fix'));
  assert.ok(!fix.some((a) => a.startsWith('--target-version')), 'no python-version → ruff default');
  assert.ok(fix[fix.indexOf('--config') + 1].includes('"spec/**"'), 'lint.testGlobs replaces the defaults');
  assert.ok(ruffArgs(lintRules('standard'), {}, ['.'], { baseline: true }).includes('--add-noqa'));
});

test('lint: ruff missing → pending, no gate; installed → sync adds lint-aquila with the vendored CLI', () => {
  const root = project();
  try {
    const init = aquila(root, 'init', '--tools=codex', '--lint=standard');
    assert.equal(init.code, 0, init.out);
    assert.match(init.out, /ruff is not installed in the project — pip install ruff/);
    let cfg = JSON.parse(readIn(root, 'docs/ai/aquila.json'));
    assert.equal(cfg.lint.engine, 'ruff');
    assert.ok(cfg.lint.pending);
    assert.ok(!cfg.gates['lint-aquila']);
    assert.match(aquila(root, 'lint').out, /ruff is not installed/);
    fakeRuff(root);
    assert.match(aquila(root, 'sync').out, /lint-aquila in pre-push and ci/);
    cfg = JSON.parse(readIn(root, 'docs/ai/aquila.json'));
    assert.equal(cfg.gates['lint-aquila'], `${PROFILE.cli} lint`);
    assert.ok(cfg.hooks.ci.includes('lint-aquila'));
    assert.equal(cfg.lint.pending, undefined);
    assert.match(readIn(root, 'AGENTS.md'), /\*\*Quality \(lint `standard`\):\*\* write code that already passes `node \.aquila\/bin\/aquila\.mjs lint rules`/);
    editConfig(root, (c) => (c.lint.level = 'off'));
    assert.match(aquila(root, 'sync').out, /lint-aquila removed from gates/);
  } finally {
    cleanup(root);
  }
});

test('lint rules and matrix speak ruff: configured, pending, review-only rules', () => {
  const root = project();
  try {
    aquila(root, 'init', '--tools=codex', '--lint=high');
    const pending = aquila(root, 'lint', 'rules').out;
    assert.match(pending, /AQ-PYF-01 .*\(engine pending; review\)/);
    assert.match(pending, /AQ-CFG-01 .*\(review\/Sonar\)/);
    fakeRuff(root);
    const rules = aquila(root, 'lint', 'rules').out;
    assert.match(rules, /AQ-PYF-01 \[Sonar S1481\] .*\(configured\)/);
    assert.match(rules, /AQ-FN-01 .*\(configured\)/);
    const matrix = aquila(root, 'lint', 'matrix', '--level=high').out;
    assert.match(matrix, /\| Rule \| ruff \(rule codes\) \|/);
    assert.match(matrix, /\| AQ-FN-01 \| PLR0913, PLR0915, PLR0912 \|/);
    assert.match(matrix, /\| AQ-TST-01 \| review\/Sonar \|/);
    assert.doesNotMatch(matrix, /ESLint/);
  } finally {
    cleanup(root);
  }
});

test('lint --fix --baseline together is refused before ruff runs', () => {
  const root = project();
  try {
    aquila(root, 'init', '--tools=codex', '--lint=standard');
    fakeRuff(root);
    const r = aquila(root, 'lint', '--fix', '--baseline');
    assert.equal(r.code, 1);
    assert.match(r.out, /--fix and --baseline do not combine with ruff/);
  } finally {
    cleanup(root);
  }
});
