// Real ruff (runs only when `ruff` is on the PATH; the package CI installs it): the catalog's codes and the
// `--config` overrides are accepted by ruff, tests get their ignores, `--baseline` records violations as noqa.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { PROFILE } from '../bin/profile.mjs';
import { aquila, cleanup, editConfig, project, readIn } from './helpers.mjs';

const DJANGO = PROFILE.framework === 'django';

const skip = spawnSync('ruff', ['--version']).status === 0 ? false : 'ruff not on the PATH';

const BAD = `import subprocess


def run(cmd, items=[]):
    print(cmd)
    try:
        subprocess.run(cmd, shell=True)
    except:
        pass
    return items == None
`;

test('ruff: every catalog code and override is valid; violations fail; tests keep their ignores; baseline', { skip }, () => {
  const root = project({
    'src/app/__init__.py': '',
    'src/app/bad.py': BAD,
    'tests/test_bad.py': 'def test_prints(capsys, unused_fixture):\n    print("ok")\n    assert True\n',
    ...(DJANGO
      ? { 'src/app/models.py': 'from django.db import models\n\n\nclass Item(models.Model):\n    name = models.CharField(max_length=10, null=True)\n' }
      : {}),
  });
  try {
    assert.equal(aquila(root, 'init', '--tools=codex', '--lint=high').code, 0);
    editConfig(root, (cfg) => (cfg.srcDirs = ['src']));
    const high = aquila(root, 'lint');
    assert.equal(high.code, 1, high.out);
    assert.doesNotMatch(high.out, /error: |unknown rule selector|invalid value/i, 'ruff accepted the arguments');
    for (const code of ['B006', 'T201', 'S602', 'E722', 'S110', 'E711', 'ANN201']) assert.match(high.out, new RegExp(`bad\\.py:\\d+:\\d+: ${code}`), code);
    if (DJANGO) for (const code of ['DJ001', 'DJ008']) assert.match(high.out, new RegExp(`models\\.py:\\d+:\\d+: ${code}`), code);
    assert.doesNotMatch(high.out, /test_bad\.py:\d+:\d+: (?:T201|ARG001|ANN)/, 'print, fixtures and annotations are fine in tests');
    const baseline = aquila(root, 'lint', '--baseline');
    assert.equal(baseline.code, 0, baseline.out);
    assert.match(readIn(root, 'src/app/bad.py'), /# noqa: /);
    assert.equal(aquila(root, 'lint').code, 0, 'only new violations fail');
    writeFileSync(join(root, 'src/app/new.py'), 'def f(x=[]):\n    return x\n');
    assert.match(aquila(root, 'lint').out, /new\.py:1:\d+: B006/);
  } finally {
    cleanup(root);
  }
});
