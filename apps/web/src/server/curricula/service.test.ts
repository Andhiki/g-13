import { expect, it } from "bun:test";
import { createDatabase } from "@g13/db/client";
import { courses } from "@g13/db/schema/courses";
import { coursePlacements, curricula, curriculumCourses } from "@g13/db/schema/curricula";
import { CourseId } from "@g13/domain/courses";
import { CurriculumCourseId, CurriculumId } from "@g13/domain/curricula";
import { createTestPlatformProxy } from "@/test/database";
import { testActor } from "../actor.test-support";
import { databaseRunners } from "../database.test-support";
import {
  inspectCourseCurricula,
  inspectCurriculum,
  linkCatalogCourse,
  setPrerequisites,
  unsatisfiableCycle,
} from "./service";

const older = CurriculumId.make("2021");
const newer = CurriculumId.make("2026");
const entry = CurriculumCourseId.make;
const rules = {
  choiceDetail: "",
  interestMode: "specialization" as const,
  doubleDegreeWithoutInterest: false,
  excludedCoreIds: [],
  preferredElectives: {},
  internship: { kind: "activity" as const, options: [], note: "", noInternshipNote: null },
  exposure: { internshipDetail: "", doubleDegreeDetail: "" },
  scheduling: {
    graduationIds: [],
    proposalId: "",
    proposalAfterRequirements: false,
    practicalWorkId: null,
    beforeDoubleDegree: [],
    overflowCourseIds: [],
    electiveSemesterStep: 1,
    communityService: null,
    starredPrerequisitesConcurrent: false,
  },
};

async function seed(db: ReturnType<typeof createDatabase>) {
  const edition = (id: CurriculumId) => ({
    id,
    edition: `Kurikulum ${id}`,
    summary: "",
    sourceTitle: "",
    sourceUrl: null,
    requiredCredits: 0,
    totalCredits: 0,
    readingNotes: [],
    academicRules: rules,
  });
  const listed = (curriculumId: CurriculumId, id: string, position: number) => ({
    curriculumId,
    id: entry(id),
    position,
    courseId: null,
    code: id,
    title: `Mata kuliah ${id}`,
    englishTitle: `Course ${id}`,
    syllabus: null,
  });
  await db.batch([
    db.insert(curricula).values([edition(older), edition(newer)]),
    db.insert(courses).values([
      { id: CourseId.make("DB"), code: "DB", nameId: "Basis Data", nameEn: "Database" },
      {
        id: CourseId.make("OLD"),
        code: "OLD",
        nameId: "Lama",
        nameEn: "Old",
        deletedAt: new Date(0),
      },
    ]),
    db
      .insert(curriculumCourses)
      .values([
        listed(newer, "A", 0),
        listed(newer, "B", 1),
        listed(newer, "C", 2),
        listed(older, "X", 0),
      ]),
    db.insert(coursePlacements).values(
      [3, 5].map((semester, position) => ({
        curriculumId: newer,
        curriculumCourseId: entry("B"),
        position,
        section: "elective" as const,
        label: "Pilihan bebas (P)" as const,
        groupName: "Pilihan bebas",
        groupKind: "elective" as const,
        semester,
        semesterLabel: String(semester),
        credits: 3,
        prerequisiteRaw: "-",
        printedPage: null,
        pdfPage: null,
      })),
    ),
  ]);
}

it("lets moderators link catalog courses and edit prerequisites, rejecting unsatisfiable ones", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await seed(db);
    const { run, result } = databaseRunners(db);
    const maintainer = testActor("maintainer", "maintainer");
    const target = { curriculumId: newer, curriculumCourseId: entry("B") };

    for (const role of [undefined, null, "user"] as const) {
      const actor = testActor("user", role);
      expect(await result(inspectCurriculum(actor, { curriculumId: null }))).toEqual({
        data: null,
        error: "FORBIDDEN",
      });
      expect(
        await result(setPrerequisites(actor, { ...target, timing: "before", prerequisiteIds: [] })),
      ).toEqual({ data: null, error: "FORBIDDEN" });
    }

    // Without a choice the newest edition opens.
    const opened = await run(inspectCurriculum(maintainer, { curriculumId: null }));
    expect(opened.curriculumId).toBe(newer);
    expect(opened.editions.map((edition) => edition.id)).toEqual([older, newer]);
    expect(opened.courses.map((course) => course.id)).toEqual([entry("A"), entry("B"), entry("C")]);
    expect(opened.courses[1]?.placements.map((placement) => placement.semester)).toEqual([3, 5]);
    expect(
      await result(inspectCurriculum(maintainer, { curriculumId: CurriculumId.make("1999") })),
    ).toEqual({ data: null, error: "NOT_FOUND" });

    // Catalog link: active courses only, and unlinking is allowed.
    expect(
      await result(linkCatalogCourse(maintainer, { ...target, courseId: CourseId.make("OLD") })),
    ).toEqual({ data: null, error: "CONFLICT" });
    await run(linkCatalogCourse(maintainer, { ...target, courseId: CourseId.make("DB") }));
    expect(await run(inspectCourseCurricula(maintainer, CourseId.make("DB")))).toEqual([
      {
        curriculumId: newer,
        edition: "Kurikulum 2026",
        id: entry("B"),
        code: "B",
        title: "Mata kuliah B",
        semesters: ["3", "5"],
      },
    ]);
    await run(linkCatalogCourse(maintainer, { ...target, courseId: null }));
    expect(await run(inspectCourseCurricula(maintainer, CourseId.make("DB")))).toEqual([]);
    expect(
      await result(
        linkCatalogCourse(maintainer, {
          curriculumId: older,
          curriculumCourseId: entry("A"),
          courseId: null,
        }),
      ),
    ).toEqual({ data: null, error: "NOT_FOUND" });

    // Prerequisites replace the set of one timing; a course moves between timings.
    await run(
      setPrerequisites(maintainer, { ...target, timing: "before", prerequisiteIds: [entry("A")] }),
    );
    await run(
      setPrerequisites(maintainer, {
        ...target,
        timing: "concurrent",
        prerequisiteIds: [entry("A"), entry("C")],
      }),
    );
    const prerequisitesOfB = async () =>
      (await run(inspectCurriculum(maintainer, { curriculumId: newer }))).courses[1]?.prerequisites;
    expect(await prerequisitesOfB()).toEqual([
      { id: entry("A"), timing: "concurrent" },
      { id: entry("C"), timing: "concurrent" },
    ]);
    await run(
      setPrerequisites(maintainer, { ...target, timing: "concurrent", prerequisiteIds: [] }),
    );
    expect(await prerequisitesOfB()).toEqual([]);

    // Rejected: another edition's course, the course itself, and a course needed before itself.
    const rejected = async (curriculumCourseId: string, prerequisiteIds: string[]) =>
      result(
        setPrerequisites(maintainer, {
          curriculumId: newer,
          curriculumCourseId: entry(curriculumCourseId),
          timing: "before",
          prerequisiteIds: prerequisiteIds.map((id) => entry(id)),
        }),
      );
    expect(await rejected("B", ["X"])).toEqual({
      data: null,
      error: "INVALID_INPUT",
      reason: "unknown",
    });
    expect(await rejected("B", ["B"])).toEqual({
      data: null,
      error: "INVALID_INPUT",
      reason: "self",
    });
    await run(
      setPrerequisites(maintainer, { ...target, timing: "before", prerequisiteIds: [entry("A")] }),
    );
    await run(
      setPrerequisites(maintainer, {
        curriculumId: newer,
        curriculumCourseId: entry("C"),
        timing: "before",
        prerequisiteIds: [entry("B")],
      }),
    );
    expect(await rejected("A", ["C"])).toEqual({
      data: null,
      error: "INVALID_INPUT",
      reason: "cycle",
      cycle: [entry("A"), entry("B"), entry("C"), entry("A")],
    });
    expect(await prerequisitesOfB()).toEqual([{ id: entry("A"), timing: "before" }]);
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("allows cycles of corequisites but not cycles through a course taken before", () => {
  const edge = (
    prerequisiteId: string,
    curriculumCourseId: string,
    timing: "before" | "concurrent",
  ) => ({
    prerequisiteId: entry(prerequisiteId),
    curriculumCourseId: entry(curriculumCourseId),
    timing,
  });
  expect(unsatisfiableCycle([edge("A", "B", "concurrent"), edge("B", "A", "concurrent")])).toBe(
    null,
  );
  expect(unsatisfiableCycle([edge("A", "B", "before"), edge("B", "C", "before")])).toBe(null);
  expect(unsatisfiableCycle([edge("A", "B", "before"), edge("B", "A", "concurrent")])).toEqual([
    entry("B"),
    entry("A"),
    entry("B"),
  ]);
  expect(
    unsatisfiableCycle([
      edge("A", "B", "concurrent"),
      edge("B", "C", "concurrent"),
      edge("C", "A", "before"),
    ]),
  ).toEqual([entry("A"), entry("B"), entry("C"), entry("A")]);
});
