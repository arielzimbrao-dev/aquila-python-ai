# Golden files

One **real example per artifact type** (module of the public API, domain service, I/O adapter, data
model, CLI command, unit test, integration test, fixture, …), registered in the project's `docs/ai/golden.md`.
Before writing a new artifact, the agent copies the **pattern** of the golden file of the same type — not the
one next door, which may be a 1,500-line module with global state.

Each entry has the path and 2–3 lines on **why** it is the pattern (boundaries, transaction, tests). If a
golden file is renamed or grows beyond an example, replace it in the same task. `aquila-init` proposes
candidates; the dev validates.
