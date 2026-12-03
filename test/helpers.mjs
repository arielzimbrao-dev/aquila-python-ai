// CLI test utilities (Python packages). Each test creates a temporary git repository with a Python project
// (pyproject.toml, no package.json, no node_modules) and runs the real CLI of this package against it. The
// CLI copies itself into the project's .aquila/bin on sync; `vendored()` runs that copy, as hooks and CI do.
// Same exports as the shared helpers, so the shared tests (codex-budget, models, plugin…) run here too.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROFILE } from '../bin/profile.mjs';

/** This package's npm name and the dependency that marks a project of its stack ("python" = any project). */
export const NAME = PROFILE.pkg;
export const FRAMEWORK = PROFILE.framework;
const DJANGO = FRAMEWORK === 'django';

export const PKG = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const CLI = join(PKG, 'bin', 'aquila.mjs');
export const LINK_TYPE = process.platform === 'win32' ? 'junction' : 'dir';

/** A pyproject.toml declaring the stack and the usual dev tools (pytest, ruff). */
export const pyproject = ({ deps = [], dev = DJANGO ? ['pytest', 'pytest-django', 'ruff'] : ['pytest', 'ruff'], python = '>=3.12', extra = '' } = {}) =>
  [
    '[project]',
    'name = "app"',
    'version = "0.1.0"',
    `requires-python = "${python}"`,
    `dependencies = [${[...(DJANGO ? ['django>=5.2,<6'] : []), ...deps].map((d) => `"${d}"`).join(', ')}]`,
    '',
    '[dependency-groups]',
    `dev = [${dev.map((d) => `"${d}"`).join(', ')}]`,
    extra,
    '',
  ].join('\n');

export function project(files = {}, { python = true } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'aquila-'));
  execFileSync('git', ['init', '-q'], { cwd: root });
  if (python) writePackage(root);
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
}

/** The stack's manifest (pyproject.toml; Django also gets manage.py and a project package). */
export function writePackage(root) {
  writeFileSync(join(root, 'pyproject.toml'), pyproject());
  mkdirSync(join(root, 'app'), { recursive: true });
  writeFileSync(join(root, 'app', '__init__.py'), '');
  if (DJANGO) {
    writeFileSync(join(root, 'manage.py'), 'import sys\n\nif __name__ == "__main__":\n    sys.exit(0)\n');
    writeFileSync(join(root, 'app', 'settings.py'), 'DEBUG = False\n');
  }
}

/** Node packages declare a devDependency here; a Python project has nothing to declare (the CLI is vendored). */
export function install() {}

export function aquila(root, ...args) {
  return aquilaWithEnv(root, {}, ...args);
}

export function aquilaWithEnv(root, extraEnv, ...args) {
  const r = spawnSync(process.execPath, [CLI, ...args], {
    cwd: root,
    env: { ...process.env, AQUILA_ROOT: root, ...extraEnv },
    encoding: 'utf8',
  });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}

/** Runs the copy vendored in <root>/.aquila/bin, from the project folder and without AQUILA_ROOT (like a hook). */
export function vendored(root, ...args) {
  const env = { ...process.env };
  delete env.AQUILA_ROOT;
  const r = spawnSync(process.execPath, [join('.aquila', 'bin', 'aquila.mjs'), ...args], { cwd: root, env, encoding: 'utf8' });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}

export const readIn = (root, path) => readFileSync(join(root, path), 'utf8');
export const editConfig = (root, fn) => {
  const cfg = JSON.parse(readIn(root, 'docs/ai/aquila.json'));
  fn(cfg);
  writeFileSync(join(root, 'docs/ai/aquila.json'), JSON.stringify(cfg, null, 2));
};
export const cleanup = (root) => rmSync(root, { recursive: true, force: true });
export const git = (root, ...args) => {
  try {
    return execFileSync('git', args, {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
};
