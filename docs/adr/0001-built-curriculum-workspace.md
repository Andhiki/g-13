# Keep curriculum data in a built workspace package

Superseded by [ADR 0007](0007-curriculum-in-d1.md).

The Bun and Turborepo workspace builds `@g13/curriculum` with tsdown. The package owns each edition's source data, normalization, syllabi, academic rules, contracts, and synchronous curriculum queries; the web app owns scheduling and presentation. Consumers import JavaScript and declarations from `dist`, never package source, keeping dataset types behind a stable package boundary.

The build precomputes normalized curriculum records and emits shared course references without shipping raw audit data or adapters to the browser. Syllabi ship inside the curriculum data; the web app lazy-loads only the course panel that renders them. Source evidence stays in the repository for review.
