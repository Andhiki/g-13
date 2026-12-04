# Agent instructions

Write every GitHub issue, pull request, comment, review, and commit message in English, even when the conversation or existing text is in Indonesian. User-facing app copy and its Indonesian translations are product content and stay as they are.

[CONTRIBUTING.md](CONTRIBUTING.md) covers setup, verification, and release. [apps/web/src/server/AGENTS.md](apps/web/src/server/AGENTS.md) covers server code. [CONTEXT.md](CONTEXT.md) is the domain glossary; [docs/adr/](docs/adr/) explains why the code is shaped as it is.

GitHub Issues (`Andhiki/g-13`) are the spec, the tickets, and the progress log: read the issue you are working on, comment as work advances, close it once its acceptance criteria are met. Rules in [docs/issue-tracker.md](docs/issue-tracker.md), labels in [docs/triage-labels.md](docs/triage-labels.md).

A PR that completes an issue carries `Closes #123`, one line per issue; use `Refs #123` for partial work.

`bun run check` must exit 0. It runs lint, format, typecheck, and every test — including [scripts/repo-policy.test.ts](scripts/repo-policy.test.ts), which enforces the repository rules that used to be written out here. When one of those tests fails, its message names the convention.
