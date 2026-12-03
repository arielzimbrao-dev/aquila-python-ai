// A Python project in a subfolder, next to a Node aquila project: one shared .aquila-hooks dispatcher (v3) runs
// each project's gates — this package through its vendored .aquila/bin, the Node one from its node_modules.
// The commits run the real hooks through git's own `sh` (Git Bash on Windows, /bin/sh on Linux/macOS).
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { aquila, editConfig, git, NAME, PKG, pyproject } from './helpers.mjs';

const write = (root, path, content) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
};
const read = (root, path) => readFileSync(join(root, path), 'utf8');
const SIBLING = 'aquila-react-ai';
const MARK = "require('fs').appendFileSync(require('path').join(process.cwd(), '..', 'hooks.log'), 'backend ' + process.argv[2] + '\\n');";

function repo() {
  const top = mkdtempSync(join(tmpdir(), 'aquila-pymono-'));
  execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: top });
  git(top, 'config', 'user.email', 'test@example.com');
  git(top, 'config', 'user.name', 'test');
  git(top, 'config', 'core.autocrlf', 'false');
  return top;
}

/** The Node sibling as its own init leaves it: its bin (a recorder) in node_modules and its registry line. */
function sibling(top) {
  write(top, 'frontend/package.json', '{}');
  write(top, 'frontend/docs/ai/aquila.json', '{}');
  write(
    top,
    `frontend/node_modules/${SIBLING}/bin/aquila.mjs`,
    "import { appendFileSync } from 'node:fs';\nimport { join } from 'node:path';\nappendFileSync(join(process.cwd(), '..', 'hooks.log'), `frontend ${process.argv.slice(2).join(' ')}\\n`);\n",
  );
}

const commit = (top, ...paths) => {
  for (const path of paths) write(top, path, `${Date.now()}${Math.random()}\n`);
  rmSync(join(top, 'hooks.log'), { force: true });
  assert.equal(spawnSync('git', ['add', '-A'], { cwd: top }).status, 0);
  const c = spawnSync('git', ['commit', '-q', '-m', paths.join(' ')], { cwd: top, encoding: 'utf8' });
  assert.equal(c.status, 0, `${c.stdout}${c.stderr}`);
  return existsSync(join(top, 'hooks.log')) ? read(top, 'hooks.log').trim().split('\n').sort() : [];
};

test('backend/ (this package, vendored CLI) + frontend/ (Node sibling): each commit runs only its project', () => {
  const top = repo();
  try {
    sibling(top);
    const backend = join(top, 'backend');
    write(backend, 'pyproject.toml', pyproject());
    write(backend, 'app/__init__.py', '');
    write(backend, 'mark.js', MARK);
    const init = aquila(backend, 'init', '--tools=codex', '--lint=off');
    assert.equal(init.code, 0, init.out);
    editConfig(backend, (cfg) => {
      cfg.gates = { mark: 'node mark.js gate' };
      cfg.hooks = { 'pre-commit': ['mark'], 'pre-push': [], ci: ['mark'] };
    });
    assert.equal(aquila(backend, 'sync').code, 0);
    // The sibling's init registers itself; this package keeps its line and never touches the other.
    write(top, '.aquila-hooks/projects', `${read(top, '.aquila-hooks/projects')}${SIBLING} frontend\n`);
    assert.match(read(top, '.aquila-hooks/projects'), new RegExp(`^${NAME} backend$`, 'm'));
    assert.equal(read(top, '.aquila-hooks/pre-commit'), read(PKG, 'githooks/dispatcher'));
    assert.match(read(top, '.github/workflows/aquila-gates-backend.yml'), /working-directory: 'backend'[\s\S]*setup-python/);
    assert.ok(!existsSync(join(backend, 'node_modules')), 'the Python project has no node_modules');
    commit(top, 'setup.txt'); // the setup files themselves

    assert.deepEqual(commit(top, 'backend/app/a.py'), ['backend gate']);
    assert.deepEqual(commit(top, 'frontend/src/App.tsx'), ['frontend gate pre-commit']);
    assert.deepEqual(commit(top, 'backend/app/b.py', 'frontend/src/b.tsx'), ['backend gate', 'frontend gate pre-commit']);
    assert.deepEqual(commit(top, 'README.md'), [], 'a file of no project runs nothing');
  } finally {
    rmSync(top, { recursive: true, force: true });
  }
});

test('a project at the repository root whose .aquila/bin is missing fails the hook with the fix', () => {
  const top = repo();
  try {
    write(top, 'pyproject.toml', pyproject());
    assert.equal(aquila(top, 'init', '--tools=codex', '--lint=off').code, 0);
    rmSync(join(top, '.aquila', 'bin'), { recursive: true, force: true });
    write(top, 'x.py', '');
    assert.equal(spawnSync('git', ['add', '-A'], { cwd: top }).status, 0);
    const c = spawnSync('git', ['commit', '-q', '-m', 'x'], { cwd: top, encoding: 'utf8' });
    assert.notEqual(c.status, 0);
    assert.match(`${c.stdout}${c.stderr}`, new RegExp(`Python: npx -y ${NAME}@latest sync`));
  } finally {
    rmSync(top, { recursive: true, force: true });
  }
});
