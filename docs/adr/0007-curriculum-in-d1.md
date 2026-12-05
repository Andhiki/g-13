# Store curricula in D1

Curricula live in D1 next to the lecturers, courses and reviews they relate to, replacing the built `@g13/curriculum` package ([ADR 0001](0001-built-curriculum-workspace.md)). One relational shape lets a curriculum course link to its catalog course, prerequisites be edges moderators edit, and lecturers link to the courses they teach. A built package could only change through a release.

- `curricula` holds each edition's metadata and its academic rules as JSON. The rules are planner configuration that references curriculum course IDs, not data other tables join on.
- `curriculum_courses` lists each edition's courses with the code and titles that edition prints, keyed by `(curriculum_id, id)`. The IDs are the ones map URLs and the rules already used. `course_id` links to the catalog course; it is null for elective slots, activities, MBKM modules and thesis courses the catalog leaves out.
- `course_placements` keeps every placement, because one course's placements differ in every field.
- `curriculum_prerequisites` holds resolved edges with their timing and printed order. The raw prerequisite text stays on placements as evidence; the course panel shows the parts no edge covers.
- `lecturer_courses` links lecturers to catalog courses.

The public map and roadmap load every edition in one server function (one D1 batch) in the `Curriculum`, `AcademicRules` and relation shape the app already used, now defined in `packages/domain`. Syllabi load per course. Both pages render per request instead of being prerendered, so a dashboard edit shows on the next load. The planner stays a pure function of the loaded edition. URL validation checks shape only; whether an edition offers an interest, internship tier or elective is decided once the catalog has loaded.

A new edition, or a correction from the official document, is a migration. Source PDFs, extraction JSON and audits stay in `docs/curriculum/` as evidence.
