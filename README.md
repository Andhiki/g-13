# g-13 — UGM Computer Science Course Map

A community-built, open-source guide to UGM Computer Science courses. Explore the
curriculum, see which courses depend on others, and sketch a semester-by-semester
study plan. A prerequisite is a course you need to take first.

![The g-13 course map showing courses and prerequisite links](docs/assets/peta-kurikulum-preview.png)

Use the course map, search for a course, open its details, or try the roadmap. This
is a community project. It is **not an official UGM or department service**, and
the roadmap does not replace department rules.

## Run the project on your computer

You’ll need [Git](https://git-scm.com/downloads),
[Bun 1.4.4](https://bun.sh/docs/installation), and Node.js 26.13 or newer, the
versions pinned in `package.json`. Bun runs the website, the shared packages,
and the unit tests. Node.js is still required for the Remotion trailer build,
the Cloudflare CLI, and the local browser E2E runner.

1. Download the project and enter its folder:

   ```sh
   git clone https://github.com/Andhiki/g-13.git
   cd g-13
   ```

2. Install the project’s dependencies:

   ```sh
   bun install --frozen-lockfile
   ```

3. Create your local settings file:

   ```sh
   cp apps/web/.env.example apps/web/.env
   ```

   The example holds local-only placeholder secrets, so the site runs without
   any accounts. Replace a value only when you need that integration, such as
   GitHub sign-in or the alumni directory.

4. Start the website:

   ```sh
   bun run dev
   ```

   This builds the shared packages, applies database migrations to a local
   database, and starts the site. Open the local address printed in your
   terminal. It is usually `http://localhost:5173`.

Press `Ctrl+C` in the terminal to stop the website.

## How the project is put together

Bun installs dependencies and runs commands. Turborepo coordinates commands
across the website, trailer, and shared packages in this repository.

```mermaid
flowchart LR
    curriculum["packages/curriculum<br/>Course data and rules"] --> web["apps/web<br/>Website"]
    translations["packages/i18n<br/>Translations"] --> web
    curriculum --> trailer["apps/trailer<br/>Trailer"]
```

Each curriculum’s data and rules live in `packages/curriculum/`. Building that
package produces JavaScript and TypeScript declarations in `dist/`. The website
in `apps/web/` imports the built package as `@g13/curriculum` to show the map,
course details, and roadmap.

When you run `bun run dev` or `bun run build`, Turborepo builds the packages the
website needs first.

## Where to find things

- `apps/web/src/routes/` — route entries and colocated feature code in ignored
  `-` folders, including the course map, roadmap, and exam archive.
- `apps/web/src/ui/` — shared buttons, dialogs, and other interface pieces.
- `packages/curriculum/src/curricula/` — data and rules for each curriculum.
- `packages/curriculum/src/contracts/` — shared descriptions of the data’s shape.
- `packages/i18n/` — shared translations.
- `apps/trailer/` — Remotion video project.
- `docs/adr/` — important technical decisions.
- `docs/` — contributor and agent workflows.

The alumni directory reads from a Strapi collection through a server route. It needs
a `STRAPI_API_TOKEN` secret; see the
[alumni directory guide](docs/alumni-directory.md) before running or deploying it.

Anonymous lecturer reviews are protected by a per-browser rate limit with a per-IP
backstop and an invisible Cloudflare Turnstile check. Set
`REVIEW_RATE_LIMIT_SECRET`, `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, and the
server-only `OPENAI_API_KEY` used to screen review text; see the
[lecturer reviews guide](docs/lecturer-reviews.md) before running or deploying it.

Production 5xx responses are reported to a private Discord channel when the
`DISCORD_ERROR_WEBHOOK_URL` secret is set; see the
[error reporting guide](docs/error-reporting.md).

For website changes, start in `apps/web/`. For curriculum changes, start in
`packages/curriculum/` and include an official source. Read the
[curriculum import guide](docs/curriculum-import.md) before changing
curriculum data.

## Want to contribute?

Everyone is welcome, including people who are new to programming.

- Have an idea or found a problem? [Open an issue](https://github.com/Andhiki/g-13/issues).
- Have a code or writing change ready? [Send a pull request](https://github.com/Andhiki/g-13/pulls).
- Before contributing, read the [contribution guide](CONTRIBUTING.md),
  [AGENTS.md](AGENTS.md), and [community guidelines](CODE_OF_CONDUCT.md).

Before sending a code change, run:

```sh
bun run check
```

This checks code style, formatting, TypeScript types, and tests. Fix any reported
problems, then run the command again.

Verify UI changes manually. Automated tests cover data and application logic, not UI text, layout, dimensions, or animations.

## Acknowledgements

- [course.csui.dev](https://course.csui.dev) inspired this project.

## License and sources

Original code and documentation are available under the [MIT license](LICENSE).
Data, documents, logos, and other third-party materials have their own terms;
see [Third-Party Notices](THIRD_PARTY_NOTICES.md).
