import { expect, it } from "bun:test";
import { createDatabase } from "@g13/db/client";
import { curriculumCourses, lecturerCourses } from "@g13/db/schema/curricula";
import { reviews } from "@g13/db/schema/lecturer-reviews";
import { lecturers } from "@g13/db/schema/lecturers";
import { CourseId } from "@g13/domain/courses";
import { CurriculumCourseId, CurriculumId } from "@g13/domain/curricula";
import type { LecturerId } from "@g13/domain/lecturers";
import { ReviewId } from "@g13/domain/reviews";
import { and, eq, isNotNull } from "drizzle-orm";
import { applyMigrations, createEmptyTestPlatform, migrationTags } from "@/test/database";
import { runDatabase } from "../database.test-support";
import { getCurriculumCatalog, ruleCourseIds } from "./service";

const seedMigration = "0012_workable_rictor";

// Migration 0012 seeded both editions from the retired @g13/curriculum package, and a test
// proved the tables rebuilt it exactly. These facts pin that seed so a later migration cannot
// drift from it unnoticed.
it("seeds both editions as the curriculum documents list them", async () => {
  const platform = await createEmptyTestPlatform();
  try {
    await applyMigrations(platform.env.DB, await migrationTags());
    const db = createDatabase(platform.env.DB);
    const catalog = await runDatabase(db, getCurriculumCatalog);

    const syllabusRows = await db
      .select({ curriculumId: curriculumCourses.curriculumId })
      .from(curriculumCourses)
      .where(isNotNull(curriculumCourses.syllabus));

    const facts = catalog.map(({ curriculum, rules, relations }) => ({
      id: curriculum.id,
      all: curriculum.all.length,
      core: curriculum.core.length,
      electives: curriculum.electives.length,
      groups: curriculum.groups.length,
      placements: curriculum.all.reduce((sum, course) => sum + course.placements.length, 0),
      relations: relations.length,
      concurrent: relations.filter((relation) => relation.timing === "concurrent").length,
      syllabi: syllabusRows.filter((row) => row.curriculumId === curriculum.id).length,
      requiredCredits: curriculum.requiredCredits,
      totalCredits: curriculum.totalCredits,
      interestMode: rules.interestMode,
    }));
    expect(facts).toEqual([
      {
        id: CurriculumId.make("2021"),
        all: 173,
        core: 59,
        electives: 114,
        groups: 8,
        placements: 213,
        relations: 70,
        concurrent: 18,
        syllabi: 149,
        requiredCredits: 104,
        totalCredits: 144,
        interestMode: "laboratory",
      },
      {
        id: CurriculumId.make("2026"),
        all: 108,
        core: 46,
        electives: 62,
        groups: 8,
        placements: 144,
        relations: 65,
        // Kerja Praktik with each Magang tier (migration 0014), and Tugas Akhir with its seminar.
        concurrent: 5,
        syllabi: 97,
        requiredCredits: 109,
        totalCredits: 144,
        interestMode: "specialization",
      },
    ]);

    // 2021 accepts a prerequisite once it was taken. 2026 does so where the semester tables print a
    // star, whether or not the printed name resolved to a link.
    const accepted = (id: string) =>
      catalog.find((edition) => edition.curriculum.id === id)?.rules.scheduling.takenPrerequisites;
    expect(accepted("2021")).toBe("all");
    const starred = (
      catalog.find((edition) => edition.curriculum.id === "2026")?.curriculum.all ?? []
    )
      .filter((course) =>
        course.placements.some(
          (p) => p.groupKind !== "activity" && p.prerequisiteRaw.includes("*"),
        ),
      )
      .map((course) => course.id);
    const rules2026 = accepted("2026");
    expect(
      [...new Set(rules2026 === "all" ? [] : rules2026?.map((link) => link.target))].sort(),
    ).toEqual(starred.sort());

    // The planning rules name only courses their edition lists.
    for (const { curriculum, rules } of catalog) {
      const listed = new Set<string>(curriculum.all.map((course) => course.id));
      expect([...ruleCourseIds(rules)].filter((id) => !listed.has(id))).toEqual([]);
    }

    // Prerequisites keep the order the source prints them in.
    const newest = catalog.find((edition) => edition.curriculum.id === "2026");
    expect(
      newest?.relations
        .filter((relation) => relation.target === "PACS262303")
        .map((relation) => relation.source),
    ).toEqual([CurriculumCourseId.make("PAKF262105"), CurriculumCourseId.make("PACS262101")]);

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

// The extraction ran a section's last syllabus into the next section's heading.
it("keeps section headings out of the syllabi", async () => {
  const platform = await createEmptyTestPlatform();
  try {
    await applyMigrations(platform.env.DB, await migrationTags());
    const db = createDatabase(platform.env.DB);
    const rows = await db
      .select({ id: curriculumCourses.id, syllabus: curriculumCourses.syllabus })
      .from(curriculumCourses);

    const heading = /(?:^| )(?:[IVX]+\. (?:Kelompok )?Mata [Kk]uliah |MATA KULIAH |Minat [A-Z]).*$/;
    const stray = rows.flatMap(({ id, syllabus }) =>
      (syllabus ? [syllabus, ...(syllabus.alternatives ?? [])] : [])
        .flatMap((entry) => [entry.syllabus, ...entry.references])
        .filter((text) => heading.test(text))
        .map((text) => ({ id, text })),
    );
    expect(stray).toEqual([]);

    const references = (id: string) => rows.find((row) => row.id === id)?.syllabus?.references;
    expect(references("PAKF262105")?.at(-1)).toBe(
      "Kernighan, B.W., & Dennis M. (2006). The C Programming Language (2nd ed.). Ritchie.",
    );
    // These two listed the next course's title as a book.
    expect(references("UNU22-2012")).toEqual(["Pendidikan Kewarganegaraan, RISTEKDIKTI 2016."]);
    expect(references("MII21-2001")).toHaveLength(3);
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
