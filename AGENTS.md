# Agent instructions

Write every GitHub issue, pull request, comment, review, and commit message in English, even when the conversation or existing text is in Indonesian. User-facing app copy and its Indonesian translations are product content and stay as they are.

`bun run check` must exit 0. It runs lint, format, typecheck, and every test.

`bun run knip` must exit 0 too. It fails on unused files, exports, and dependencies.

UI work in `apps/web` follows [DESIGN.md](DESIGN.md).
