# Importing or correcting a curriculum

Curricula live in D1 ([ADR 0007](adr/0007-curriculum-in-d1.md)). A new edition is a
migration in `packages/db/migrations/` that seeds its courses, placements, prerequisites and
rules. After that, D1 is the source of truth: moderators correct courses, placements,
catalog links and prerequisites on the dashboard's Curriculum page. Changes to an edition's
rules or metadata are still a reviewed migration.

PDF layouts change between editions. Inspect the new official document and produce
reviewable JSON; there is deliberately no permanent PDF extraction script. Temporary
extraction tools may help with one document, but do not commit them.

## Evidence

- `docs/curriculum/sources/`: original PDFs and source snapshots.
- `docs/curriculum/<id>/source.json`: the edition's extracted source tables and
  provenance. Keep raw labels and every provenance field, even ones the app does
  not read.
- `docs/curriculum/<id>/syllabi.json`: syllabus records keyed by course code
  without hyphens.
- `docs/curriculum/source-conflicts.md`: places where a document contradicts itself, with
  pages. Add a case there instead of choosing an answer.
- `docs/curriculum/data/`: page manifests, visual transcriptions, and independent
  audit reports.

## Tables

The shape is defined in `packages/db/src/schema/curricula.ts`; the public contract
the map and roadmap read is `Curriculum`, `AcademicRules` and `PrerequisiteRelation`
in `packages/domain/src/curricula.ts`.

- `curricula`: the edition's ID, edition label, summary, source title and URL,
  required and total credits from the official source (never computed), reading
  notes for unresolved ambiguity, and its academic rules.
- `curriculum_courses`: one row per course the edition lists, in listing order
  (`position`), with the printed code, Indonesian and English titles, and syllabus.
  A course has one stable ID within its edition, with repeated semesters or groups
  as placements. Link `course_id` to the catalog course when the edition's course is
  the same subject (the code, or the newer code migration 0002 merged it into);
  leave it null for slots, activities, MBKM modules and thesis courses.
- `course_placements`: one row per placement: section (`core`, `interest`,
  `elective`), category label, group and group kind, semester (null when the source
  gives none) and its raw label, credits, the raw prerequisite text, and printed and
  PDF pages. `core`, `electives` and the elective groups derive from these.
- `curriculum_prerequisites`: resolved prerequisite edges with timing (`before`, or
  `concurrent` where the edition's starred prerequisites allow taking both together)
  and their printed order. Resolve a prerequisite only when its text names exactly
  one course of the same edition; unresolved text stays in `prerequisite_raw` and the
  course panel shows it.

Do not silently merge distinct courses with conflicting reused codes. Preserve
placeholders and ambiguity explicitly; do not invent course codes or prerequisites.

## Syllabi

Each curriculum course stores at most one syllabus:

```json
{
  "title": "Source heading",
  "description": "Source description, or an empty string when absent",
  "syllabus": "Source topic text",
  "references": ["Source reference text"],
  "printedPage": 10,
  "pdfPage": 25,
  "alternatives": []
}
```

`alternatives` is optional. Repeated codes with matching titles retain separate
versions and page references; the first source occurrence is the primary record,
not a claim of authority. Conflicting titles under the same code remain unresolved
and get no syllabus until reviewed. Never alias codes by title alone. Preserve
parenthesized headings, short course codes, reference labels with or without colons,
and the boundary between syllabus text and references. Strip page headers and
footers without dropping real topics. PDF page numbers are physical, 1-based pages;
check printed page offsets for each document rather than copying them from an older
edition.

## Academic rules

Populate every field in `AcademicRules` from supported source evidence: interest
grouping and exemptions, elective recommendations, internship choices and recognized
course IDs, graduation and proposal placement, practical work, community-service
constraints, starred-prerequisite semantics, and which prerequisites stand on a course
taken without a pass (`takenPrerequisites`). Course references are curriculum
course IDs of the same edition. Unsupported recognition stays explicit in reading
notes. A new kind of rule may require extending the contract and the planner; never
silently treat a new edition as 2026.

## Add an edition

1. Read `CONTEXT.md` and the relevant ADRs. Inspect the official PDF and record its
   URL or local source path, SHA-256, edition, and page ranges in its `source.json`.
2. Add the evidence under `docs/curriculum/`. Check totals independently, unique IDs,
   repeated placements, ambiguous codes, and syllabus coverage. A syllabus count is
   not course-table coverage.
3. Write a migration that inserts the edition's rows. Keep each statement under D1's
   100 KB limit and separate statements with `--> statement-breakpoint`.
4. Pin the edition's facts (course, placement, edge and syllabus counts, credit
   totals, special rules) in `apps/web/src/server/curricula/seed.test.ts`, and add
   planner tests for its special rules. Extend `evidence.test.ts` next to it, which compares
   the migrated placements, elective slots, prerequisites and syllabi with the evidence JSON.
   A migration that corrects the data also corrects that JSON.
5. Run `bun run check` and `bun run build`. Inspect the map and the roadmap,
   including source warnings.
6. Summarize the edition and its sources in the pull request description.

The newest edition (the highest ID) opens by default.

## Remove an edition

Write a migration that deletes its prerequisites, placements, courses and edition
row. Delete or update edition-specific app fixtures and any visual calibration for
it. Keep the evidence in `docs/curriculum/` unless removal is explicitly requested.
Selectors stop offering the removed edition; explorer URLs naming it fall back to
the newest edition, and roadmap URLs resume curriculum selection.
