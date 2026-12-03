// Python project detection (bin/python.mjs through bin/stack.mjs): manifests, versions, the runner, gates, the
// CI install command, source folders and coverage thresholds — from synthetic manifests, never running Python.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PROFILE } from '../bin/profile.mjs';
import { declares, pythonCoverage, pythonInstall, pythonMajor, pythonSrcDirs, pythonVersion, runner } from '../bin/python.mjs';
import { defaultConfig, detectStack, loadPreset } from '../bin/stack.mjs';
import { cleanup, project, pyproject } from './helpers.mjs';

const DJANGO = PROFILE.framework === 'django';
const bare = (files) => project(files, { python: false });
// lint off: whether ruff is on this machine's PATH must not change the detected gates.
const config = (root) => defaultConfig(root, detectStack(root), { lint: 'off' }, { budgets: {}, configPaths: [], notes: [] });

test('declares: PEP 503 names in any manifest; a prefix of another name does not count', () => {
  const root = bare({
    'pyproject.toml': '[project]\ndependencies = ["Flask_Login>=0.6", "pytest-cov"]\n',
    'requirements/dev.txt': 'Black==24.1.0  # formatter\n-r base.txt\n',
    'Pipfile': '[dev-packages]\nmypy = "*"\n',
  });
  try {
    assert.ok(declares(root, 'flask-login'), '_ and - are the same, any case');
    assert.ok(declares(root, 'pytest-cov'));
    assert.ok(!declares(root, 'pytest'), 'pytest-cov is not pytest');
    assert.ok(declares(root, 'black'), 'requirements/ folder');
    assert.ok(declares(root, 'mypy'), 'Pipfile');
    assert.ok(!declares(root, 'ruff'));
  } finally {
    cleanup(root);
  }
});

test('versions: .python-version, requires-python, poetry; dependency installed > locked > declared', () => {
  const pinned = bare({ '.python-version': '3.13.1\n', 'pyproject.toml': 'requires-python = ">=3.10"\n' });
  const range = bare({ 'pyproject.toml': '[project]\nrequires-python = ">=3.11,<4"\n' });
  const poetry = bare({ 'pyproject.toml': '[tool.poetry.dependencies]\npython = "^3.12"\ndjango = "^5.1"\n' });
  const locked = bare({
    'pyproject.toml': '[project]\ndependencies = ["django>=4.2"]\n',
    'uv.lock': 'version = 1\n\n[[package]]\nname = "django"\nversion = "5.2.3"\n',
  });
  const installed = bare({
    'requirements.txt': 'Django==4.2.11\n',
    '.venv/lib/python3.12/site-packages/Django-6.0.1.dist-info/METADATA': '',
  });
  try {
    assert.equal(pythonVersion(pinned), '3.13');
    assert.equal(pythonVersion(range), '3.11');
    assert.equal(pythonVersion(poetry), '3.12');
    assert.equal(pythonMajor(poetry, 'django'), 5, 'poetry caret range');
    assert.equal(pythonMajor(locked, 'django'), 5, 'the lockfile wins over the range');
    assert.equal(pythonMajor(installed, 'django'), 6, 'the venv wins over the pin');
    assert.equal(pythonMajor(range, 'django'), null);
    assert.equal(pythonMajor(pinned, 'python'), '3.13');
  } finally {
    for (const r of [pinned, range, poetry, locked, installed]) cleanup(r);
  }
});

test('runner and CI install follow the package manager', () => {
  const cases = [
    [{ 'pyproject.toml': '', 'uv.lock': '' }, 'uv run ', 'uv sync --frozen'],
    [{ 'pyproject.toml': '', 'poetry.lock': '' }, 'poetry run ', 'pipx install poetry && poetry install --no-interaction'],
    [{ 'pyproject.toml': '', 'pdm.lock': '' }, 'pdm run ', 'pipx install pdm && pdm install --frozen-lockfile'],
    [{ Pipfile: '', 'Pipfile.lock': '{}' }, 'pipenv run ', 'pip install pipenv && pipenv install --dev --deploy'],
    [{ 'requirements.txt': '', 'requirements-dev.txt': '' }, '', 'pip install -r requirements.txt -r requirements-dev.txt'],
    [{ 'pyproject.toml': '[project.optional-dependencies]\ntest = ["pytest"]\n' }, '', 'pip install -e ".[test]"'],
    [{ 'pyproject.toml': '[dependency-groups]\ndev = ["pytest"]\n' }, '', 'pip install --upgrade "pip>=25.1" && pip install -e . --group dev'],
    [{ 'pyproject.toml': '[project]\nname = "x"\n' }, '', 'pip install -e .'],
    [{}, '', null],
  ];
  for (const [files, run, install] of cases) {
    const root = bare(files);
    try {
      assert.equal(runner(root), run, JSON.stringify(files));
      assert.equal(pythonInstall(root), install, JSON.stringify(files));
    } finally {
      cleanup(root);
    }
  }
});

test('gates: check-only commands for the declared/configured tools, through the runner', () => {
  const root = bare({
    'pyproject.toml': pyproject({ dev: ['pytest', 'pytest-cov', 'ruff', 'mypy', ...(DJANGO ? ['pytest-django'] : [])] }),
    'poetry.lock': '',
    ...(DJANGO ? { 'manage.py': '' } : {}),
  });
  const other = bare({
    'requirements.txt': 'flake8\nblack\npyright\n',
    'tests/test_x.py': '',
    '.coveragerc': '[report]\nfail_under = 80\n',
    'requirements-dev.txt': 'coverage\n',
    ...(DJANGO ? { 'manage.py': '' } : {}),
  });
  try {
    const cfg = config(root);
    assert.deepEqual(cfg.gates, {
      typecheck: 'poetry run mypy .',
      test: 'poetry run pytest',
      lint: 'poetry run ruff check .',
      format: 'poetry run ruff format --check .',
      coverage: 'poetry run pytest --cov',
      ...(DJANGO ? { migrations: 'poetry run python manage.py makemigrations --check --dry-run' } : {}),
    });
    assert.ok(!cfg.hooks.ci.includes('test'), '`pytest --cov` runs the suite: CI does not run it twice');
    assert.ok(cfg.hooks['pre-push'].includes('test'));
    for (const cmd of Object.values(cfg.gates)) assert.doesNotMatch(cmd, /--fix|(?:^|\s)-w(?:\s|$)|ruff format \.$/, cmd);
    const alt = config(other);
    assert.equal(alt.gates.lint, 'flake8');
    assert.equal(alt.gates.format, 'black --check .');
    assert.equal(alt.gates.typecheck, 'pyright');
    assert.equal(alt.gates.test, DJANGO ? 'python manage.py test' : 'python -m unittest discover');
    assert.equal(alt.gates.coverage, 'coverage run -m pytest && coverage report');
    assert.deepEqual(alt.coverage, { lines: 80, enforced: true });
    assert.ok(alt.hooks.ci.includes('test'), 'a different coverage command keeps test in CI');
  } finally {
    cleanup(root);
    cleanup(other);
  }
});

test('config: stack, srcDirs (src/ or top-level packages), testDirs, ci.python-version and lint engine', () => {
  const src = bare({ 'pyproject.toml': pyproject(), 'src/app/__init__.py': '', 'tests/test_a.py': '' });
  const flat = bare({
    'pyproject.toml': pyproject({ python: '>=3.11' }),
    'billing/__init__.py': '',
    'accounts/__init__.py': '',
    'tests/__init__.py': '',
    'scripts/__init__.py': '',
    'notes/readme.txt': '',
  });
  try {
    const a = config(src);
    assert.equal(a.stack, loadPreset().name);
    assert.deepEqual(a.srcDirs, ['src']);
    assert.deepEqual(a.testDirs, ['tests']);
    assert.equal(a.ci['python-version'], '3.12');
    assert.equal(a.ci['node-version'], '22', 'Node runs the vendored aquila CLI');
    assert.equal(a.lint.engine, 'ruff', 'set even at level off, for when it is turned on');
    assert.ok(!('cache' in a.ci));
    assert.deepEqual(pythonSrcDirs(flat, loadPreset()), ['accounts', 'billing']);
    assert.equal(config(flat).ci['python-version'], '3.11');
  } finally {
    cleanup(src);
    cleanup(flat);
  }
});

test('coverage: fail_under / --cov-fail-under become the threshold; otherwise the preset default, not enforced', () => {
  const toml = bare({ 'pyproject.toml': `${pyproject({ dev: ['pytest', 'pytest-cov'] })}\n[tool.coverage.report]\nfail_under = 91.5\n` });
  const ini = bare({ 'pyproject.toml': pyproject({ dev: ['pytest', 'pytest-cov'] }), 'pytest.ini': '[pytest]\naddopts = --cov=app --cov-fail-under=77\n' });
  const none = bare({ 'pyproject.toml': pyproject({ dev: ['pytest', 'pytest-cov'] }) });
  try {
    assert.deepEqual(pythonCoverage(toml, ['pyproject.toml']), { lines: 91.5 });
    assert.deepEqual(config(toml).coverage, { lines: 91.5, enforced: true });
    assert.deepEqual(config(ini).coverage, { lines: 77, enforced: true });
    assert.deepEqual(config(none).coverage, { ...loadPreset().coverage, enforced: false });
  } finally {
    for (const r of [toml, ini, none]) cleanup(r);
  }
});

test('language: Portuguese identifiers in .py files set language.code', () => {
  const pt = bare({
    'pyproject.toml': pyproject(),
    'src/app/servico.py':
      'def buscar_usuario(usuario_id):\n    return None\n\n\ndef listar_pedidos():\n    pedidos = []\n    return pedidos\n\n\nclass Pagamento:\n    valor_total = 0\n',
  });
  const en = bare({ 'pyproject.toml': pyproject(), 'src/app/service.py': 'def get_user(user_id):\n    return None\n' });
  try {
    assert.equal(config(pt).language.code, 'pt-BR');
    assert.equal(config(en).language.code, 'en');
  } finally {
    cleanup(pt);
    cleanup(en);
  }
});

test('detection: the stack is detected from its manifests, not from package.json', () => {
  const yes = bare(DJANGO ? { 'requirements.txt': 'Django==5.2\n' } : { 'setup.cfg': '[metadata]\nname = x\n' });
  const node = bare({ 'package.json': '{}' });
  try {
    assert.equal(detectStack(yes).detected, true);
    assert.equal(detectStack(node).detected, false);
  } finally {
    cleanup(yes);
    cleanup(node);
  }
});
