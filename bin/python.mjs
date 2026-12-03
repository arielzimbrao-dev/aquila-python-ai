// Python project detection (aquila-python-ai, aquila-django-ai): what package.json and npm scripts are for the
// Node packages. Reads manifests as text — pyproject.toml, setup.cfg/setup.py, Pipfile, requirements*.txt —
// and the lockfiles of uv, poetry and pdm; never runs the project's Python.
// ponytail: textual reads (no TOML parser, no dependency resolution) — a dependency declared only through an
// `-r other.txt` include or a dynamic setup.py is not seen; the dev confirms the gates at init.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const read = (root, file) => readFileSync(join(root, file), 'utf8').replace(/^﻿/, '');
const isFile = (root, file) => existsSync(join(root, file)) && statSync(join(root, file)).isFile();
const isDir = (root, dir) => existsSync(join(root, dir)) && statSync(join(root, dir)).isDirectory();
const escapeRe = (text) => text.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** PEP 503: `-`, `_` and `.` are the same character in a distribution name, any case. */
const nameRe = (dep) => dep.split(/[-_.]/).map(escapeRe).join('[-_.]');

const DEV_REQUIREMENTS = [
  'requirements-dev.txt',
  'requirements_dev.txt',
  'dev-requirements.txt',
  'requirements-test.txt',
  'requirements/dev.txt',
  'requirements/test.txt',
  'requirements/local.txt',
];

/** Manifests that declare dependencies (root requirements*.txt and requirements/*.txt included). */
export function manifests(root) {
  const reqs = (dir) =>
    isDir(root, dir || '.')
      ? readdirSync(join(root, dir || '.'))
          .filter((n) => /^(?:.*requirements.*|dev|test|base|local|prod(?:uction)?)\.(?:txt|in)$/i.test(n))
          .map((n) => (dir ? `${dir}/${n}` : n))
      : [];
  return ['pyproject.toml', 'setup.cfg', 'setup.py', 'Pipfile', ...reqs(''), ...reqs('requirements')].filter((f) =>
    isFile(root, f),
  );
}

/** Is `dep` declared in any manifest? (`pytest` does not match `pytest-cov`.) */
export function declares(root, dep) {
  const re = new RegExp(String.raw`(?:^|[\s"'\[,(])${nameRe(dep)}(?=\s*(?:\[|[<>=!~^;"',)@]|$))`, 'im');
  return manifests(root).some((f) => re.test(read(root, f)));
}

/** Version of an installed distribution in the project's virtualenv (.venv/venv), or null. */
function installedVersion(root, dep) {
  const re = new RegExp(`^${nameRe(dep)}-(\\d+(?:\\.\\d+)*)[^-]*\\.dist-info$`, 'i');
  for (const venv of ['.venv', 'venv']) {
    const libs = [join(venv, 'Lib', 'site-packages')];
    if (isDir(root, join(venv, 'lib')))
      for (const py of readdirSync(join(root, venv, 'lib'))) libs.push(join(venv, 'lib', py, 'site-packages'));
    for (const lib of libs.filter((l) => isDir(root, l)))
      for (const name of readdirSync(join(root, lib))) {
        const m = re.exec(name);
        if (m) return m[1];
      }
  }
  return null;
}

/** Version pinned in a lockfile (uv.lock, poetry.lock, pdm.lock: `name = "x"` then `version = "…"`; Pipfile.lock). */
function lockedVersion(root, dep) {
  const re = new RegExp(String.raw`name\s*=\s*"${nameRe(dep)}"\s*\r?\nversion\s*=\s*"(\d+(?:\.\d+)*)`, 'i');
  for (const lock of ['uv.lock', 'poetry.lock', 'pdm.lock'].filter((f) => isFile(root, f))) {
    const m = re.exec(read(root, lock));
    if (m) return m[1];
  }
  if (isFile(root, 'Pipfile.lock')) {
    const m = new RegExp(String.raw`"${nameRe(dep)}"\s*:\s*\{[^}]*?"version"\s*:\s*"==(\d+(?:\.\d+)*)`, 'i').exec(
      read(root, 'Pipfile.lock'),
    );
    if (m) return m[1];
  }
  return null;
}

/** Lower bound of the declared range (`Django>=4.2,<6` → 4.2; poetry `django = "^5.0"` → 5.0). */
function declaredVersion(root, dep) {
  const re = new RegExp(
    String.raw`(?:^|[\s"'\[,(])${nameRe(dep)}\s*(?:\[[^\]]*\])?\s*(?:=\s*["'{][^\d\n]*|[<>=!~^]=?\s*)(\d+(?:\.\d+)*)`,
    'im',
  );
  for (const f of manifests(root)) {
    const m = re.exec(read(root, f));
    if (m) return m[1];
  }
  return null;
}

/** The interpreter version the project targets: `.python-version`, else `requires-python` (lower bound). */
export function pythonVersion(root) {
  if (isFile(root, '.python-version')) {
    const m = /^\s*(?:cpython-|python)?(3\.\d+)/im.exec(read(root, '.python-version'));
    if (m) return m[1];
  }
  for (const f of ['pyproject.toml', 'setup.cfg'].filter((x) => isFile(root, x))) {
    const m = /^\s*(?:requires-python|python_requires)\s*=\s*["']?[^\d\n]*(3\.\d+)/im.exec(read(root, f));
    if (m) return m[1];
    // poetry: [tool.poetry.dependencies] python = "^3.11"
    const p = /^\s*python\s*=\s*["'][^\d\n]*(3\.\d+)/im.exec(read(root, f));
    if (p) return p[1];
  }
  return null;
}

/**
 * Major of a dependency (installed in the venv, else locked, else declared), or for "python" the targeted
 * "3.x" string. ponytail: "python" returns a string (3.10 ≠ 3.1 as a number); only displayed, never compared.
 */
export function pythonMajor(root, dep) {
  if (dep === 'python') return pythonVersion(root);
  const v = installedVersion(root, dep) ?? lockedVersion(root, dep) ?? declaredVersion(root, dep);
  const major = /^\d+/.exec(v ?? '')?.[0];
  return major ? Number(major) : null;
}

/** How the project runs its tools: through its package manager, or straight from the (activated) environment. */
export function runner(root) {
  if (isFile(root, 'uv.lock')) return 'uv run ';
  if (isFile(root, 'poetry.lock')) return 'poetry run ';
  if (isFile(root, 'pdm.lock')) return 'pdm run ';
  if (isFile(root, 'Pipfile')) return 'pipenv run ';
  return '';
}

const CONFIG_TEXT = ['pyproject.toml', 'setup.cfg', 'tox.ini'];

/** One condition of a preset gate candidate: dep:<name>, file:<path>, dir:<path>, text:<in pyproject/setup.cfg/tox.ini>. */
function holds(root, condition) {
  const [kind, ...rest] = condition.split(':');
  const value = rest.join(':');
  if (kind === 'dep') return declares(root, value);
  if (kind === 'file') return isFile(root, value);
  if (kind === 'dir') return isDir(root, value);
  if (kind === 'text') return CONFIG_TEXT.some((f) => isFile(root, f) && read(root, f).includes(value));
  throw new Error(`stack preset: unknown gate condition ${condition}`);
}

/**
 * Gates from the preset's candidates (`gates.<name>.python`: [{ cmd, if: [conditions] }], first match wins;
 * `{run}` → the runner). No candidate holds → no gate (the dev adds it).
 */
export function pythonGates(root, preset) {
  const run = runner(root);
  const gates = {};
  for (const [name, spec] of Object.entries(preset.gates)) {
    const pick = (spec.python ?? []).find((c) => c.if.some((cond) => holds(root, cond)));
    if (!pick) continue;
    const cmd = pick.cmd.replaceAll('{run}', run);
    gates[name] = spec.when ? { cmd, when: spec.when } : cmd;
  }
  return gates;
}

/** A dev/test extra in [project.optional-dependencies], or a PEP 735 group in [dependency-groups]. */
function devSection(text, header) {
  const at = text.indexOf(`[${header}]`);
  if (at < 0) return null;
  const body = text.slice(at + header.length + 2).split(/^\[/m)[0];
  return /^\s*["']?(dev|test|tests)["']?\s*=/m.exec(body)?.[1] ?? null;
}

/** The CI install command for the project's package manager (null when there is nothing to install). */
export function pythonInstall(root) {
  if (isFile(root, 'uv.lock')) return 'uv sync --frozen';
  if (isFile(root, 'poetry.lock')) return 'pipx install poetry && poetry install --no-interaction';
  if (isFile(root, 'pdm.lock')) return 'pipx install pdm && pdm install --frozen-lockfile';
  if (isFile(root, 'Pipfile'))
    return `pip install pipenv && pipenv install --dev${isFile(root, 'Pipfile.lock') ? ' --deploy' : ''}`;
  const reqs = ['requirements.txt', DEV_REQUIREMENTS.find((f) => isFile(root, f))].filter((f) => f && isFile(root, f));
  if (reqs.length) return `pip install ${reqs.map((f) => `-r ${f}`).join(' ')}`;
  if (isFile(root, 'pyproject.toml')) {
    const text = read(root, 'pyproject.toml');
    const extra = devSection(text, 'project.optional-dependencies');
    if (extra) return `pip install -e ".[${extra}]"`;
    const group = devSection(text, 'dependency-groups');
    // PEP 735 groups: pip ≥ 25.1.
    if (group) return `pip install --upgrade "pip>=25.1" && pip install -e . --group ${group}`;
    return 'pip install -e .';
  }
  if (isFile(root, 'setup.py') || isFile(root, 'setup.cfg')) return 'pip install -e .';
  return null;
}

const NOT_SOURCE = /^(?:tests?|docs?|scripts?|examples?|migrations|node_modules|venv|build|dist|site-packages)$/i;

/** Source folders: the preset's (src/) when present, else the top-level packages (folders with __init__.py). */
export function pythonSrcDirs(root, preset) {
  const own = preset.srcDirs.filter((d) => isDir(root, d));
  if (own.length) return own;
  return readdirSync(root)
    .filter((n) => !n.startsWith('.') && !NOT_SOURCE.test(n) && isDir(root, n) && isFile(root, `${n}/__init__.py`))
    .sort();
}

/** Thresholds coverage.py enforces (`fail_under`, pytest-cov `--cov-fail-under`): one total, as lines. */
export function pythonCoverage(root, files) {
  for (const file of files.filter((f) => isFile(root, f))) {
    const m = /(?:\bfail_under|--cov-fail-under)\s*[=\s]\s*(\d+(?:\.\d+)?)/.exec(read(root, file));
    if (m) return { lines: Number(m[1]) };
  }
  return null;
}
