import { expect, it } from "bun:test";
import { and, asc, eq } from "drizzle-orm";
import {
  getAcademicRules,
  getCurriculum,
  getRelations,
  getSyllabus,
  listCurricula,
} from "@g13/curriculum";
import { createDatabase } from "@g13/db/client";
import {
  coursePlacements,
  curricula,
  curriculumCourses,
  curriculumPrerequisites,
  lecturerCourses,
} from "@g13/db/schema/curricula";
import { reviews } from "@g13/db/schema/lecturer-reviews";
import { lecturers } from "@g13/db/schema/lecturers";
import { CourseId } from "@g13/domain/courses";
import { CurriculumCourseId, CurriculumId } from "@g13/domain/curricula";
import { LecturerId } from "@g13/domain/lecturers";
import { ReviewId } from "@g13/domain/reviews";
import { applyMigrations, createEmptyTestPlatform, migrationTags } from "@/test/database";

const seedMigration = "0012_salty_zzzax";

it("seeds every edition so it rebuilds exactly what @g13/curriculum ships", async () => {
  const platform = await createEmptyTestPlatform();
  try {
    await applyMigrations(platform.env.DB, await migrationTags());
    const db = createDatabase(platform.env.DB);

    for (const expected of listCurricula()) {
      const curriculumId = CurriculumId.make(expected.id);
      const [row] = await db.select().from(curricula).where(eq(curricula.id, curriculumId));
      expect(row).toEqual({
        id: curriculumId,
        edition: expected.edition,
        summary: expected.summary,
        sourceTitle: expected.sourceTitle,
        sourceUrl: expected.sourceUrl,
        requiredCredits: expected.requiredCredits,
        totalCredits: expected.totalCredits,
        readingNotes: expected.readingNotes,
        academicRules: getAcademicRules(expected.id),
      });

      const entries = await db
        .select()
        .from(curriculumCourses)
        .where(eq(curriculumCourses.curriculumId, curriculumId))
        .orderBy(asc(curriculumCourses.position));
      const placements = await db
        .select()
        .from(coursePlacements)
        .where(eq(coursePlacements.curriculumId, curriculumId))
        .orderBy(asc(coursePlacements.position));
      // `core`, `electives` and `groups` derive from these placements, so equal courses imply them.
      const rebuilt: unknown = entries.map((entry) => ({
        id: entry.id,
        code: entry.code,
        title: entry.title,
        englishTitle: entry.englishTitle,
        placements: placements
          .filter((placement) => placement.curriculumCourseId === entry.id)
          .map(({ groupName, ...placement }) => ({
            section: placement.section,
            label: placement.label,
            group: groupName,
            groupKind: placement.groupKind,
            semester: placement.semester,
            semesterLabel: placement.semesterLabel,
            credits: placement.credits,
            prerequisiteRaw: placement.prerequisiteRaw,
            printedPage: placement.printedPage,
            pdfPage: placement.pdfPage,
          })),
      }));
      expect(rebuilt).toEqual(getCurriculum(expected.id).all);

      for (const entry of entries)
        expect(entry.syllabus ?? undefined).toEqual(getSyllabus(expected.id, entry.code));

      const edges = await db
        .select()
        .from(curriculumPrerequisites)
        .where(eq(curriculumPrerequisites.curriculumId, curriculumId));
      const relation = (source: string, target: string, timing: string) =>
        `${source}>${target}:${timing}`;
      expect(
        edges
          .map((edge) => relation(edge.prerequisiteId, edge.curriculumCourseId, edge.timing))
          .sort(),
      ).toEqual(
        getRelations(expected.id)
          .map((edge) => relation(edge.source, edge.target, edge.timing))
          .sort(),
      );
    }

    // Catalog links follow migration 0002's merges; slots and activities stay unlinked.
    const link = async (curriculumId: string, id: string) => {
      const [entry] = await db
        .select({ courseId: curriculumCourses.courseId })
        .from(curriculumCourses)
        .where(
          and(
            eq(curriculumCourses.curriculumId, CurriculumId.make(curriculumId)),
            eq(curriculumCourses.id, CurriculumCourseId.make(id)),
          ),
        );
      return entry?.courseId;
    };
    expect(await link("2021", "MII21-1002")).toBe(CourseId.make("PACS262102"));
    expect(await link("2026", "PACS262102")).toBe(CourseId.make("PACS262102"));
    expect(await link("2021", "2021-slot-10-s3")).toBeNull();
    expect(await link("2026", "PACS262702")).toBeNull();
  } finally {
    await platform.dispose();
  }
}, 60_000);

it("bootstraps teaching links from published reviews only", async () => {
  const platform = await createEmptyTestPlatform();
  try {
    const tags = await migrationTags();
    const seedIndex = tags.indexOf(seedMigration);
    await applyMigrations(platform.env.DB, tags.slice(0, seedIndex));
    const db = createDatabase(platform.env.DB);
    const [first, second] = await db.select({ id: lecturers.id }).from(lecturers).limit(2);
    if (!first || !second) throw new Error("Migration 0000 seeds the lecturer directory.");
    const review = (id: string, lecturerId: LecturerId, status: "published" | "pending") => ({
      id: ReviewId.make(id),
      lecturerId,
      courseId: CourseId.make("PACS262301"),
      termLabel: "2025/2026 Genap",
      authorName: "Anonim",
      clarity: 5,
      support: 5,
      organization: 5,
      body: "Jelas.",
      status,
    });
    await db
      .insert(reviews)
      .values([
        review("published-1", first.id, "published"),
        review("published-2", first.id, "published"),
        review("pending", second.id, "pending"),
      ]);

    await applyMigrations(platform.env.DB, tags.slice(seedIndex));

    expect(await db.select().from(lecturerCourses)).toEqual([
      { lecturerId: first.id, courseId: CourseId.make("PACS262301") },
    ]);
  } finally {
    await platform.dispose();
  }
}, 60_000);
