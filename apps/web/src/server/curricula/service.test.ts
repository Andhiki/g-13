import { expect, it } from "bun:test";
import { sql } from "drizzle-orm";
import { createDatabase } from "@g13/db/client";
import { courses } from "@g13/db/schema/courses";
import {
  coursePlacements,
  curricula,
  curriculumCourses,
  lecturerCourses,
} from "@g13/db/schema/curricula";
import { lecturers } from "@g13/db/schema/lecturers";
import { reviews } from "@g13/db/schema/lecturer-reviews";
import { CourseId } from "@g13/domain/courses";
import { CurriculumCourseId, CurriculumId } from "@g13/domain/curricula";
import { LecturerId } from "@g13/domain/lecturers";
import { ReviewId } from "@g13/domain/reviews";
import { createTestPlatformProxy } from "@/test/database";
import { testActor } from "../actor.test-support";
import { listTable } from "../database";
import { databaseRunners } from "../database.test-support";
import {
  createCurriculumCourse,
  editCurriculumCourse,
  getCourseDetails,
  inspectCourseCurricula,
  inspectCurriculum,
  linkCatalogCourse,
  removeCoursePlacement,
  removeCurriculumCourse,
  saveCoursePlacement,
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
    proposalId: "C",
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

it("saves more prerequisites than fit in one D1 statement's 100 parameters, in order", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await seed(db);
    const prerequisiteIds = Array.from({ length: 120 }, (_, index) => entry(`P${index}`));
    await db
      .insert(curriculumCourses)
      .select(
        sql`select ${newer}, value, key + 10, null, value, value, value, null from ${listTable(prerequisiteIds)}`,
      );
    const { run } = databaseRunners(db);
    const maintainer = testActor("maintainer", "maintainer");
    const target = { curriculumId: newer, curriculumCourseId: entry("B") };
    const saved = async () =>
      (await run(inspectCurriculum(maintainer, { curriculumId: newer }))).courses[1]?.prerequisites;

    await run(setPrerequisites(maintainer, { ...target, timing: "before", prerequisiteIds }));
    expect(await saved()).toEqual(prerequisiteIds.map((id) => ({ id, timing: "before" })));

    // Reordering, dropping and moving to the other timing still replace the set.
    const kept = prerequisiteIds.slice(0, 30).reverse();
    await run(setPrerequisites(maintainer, { ...target, timing: "before", prerequisiteIds: kept }));
    expect(await saved()).toEqual(kept.map((id) => ({ id, timing: "before" })));
    await run(
      setPrerequisites(maintainer, { ...target, timing: "concurrent", prerequisiteIds: kept }),
    );
    expect(await saved()).toEqual(kept.map((id) => ({ id, timing: "concurrent" })));
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("refuses one of two simultaneous saves that together need a course before itself", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await seed(db);
    const { run, result } = databaseRunners(db);
    const maintainer = testActor("maintainer", "maintainer");
    const save = (id: string, timing: "before" | "concurrent", prerequisiteIds: string[]) =>
      setPrerequisites(maintainer, {
        curriculumId: newer,
        curriculumCourseId: entry(id),
        timing,
        prerequisiteIds: prerequisiteIds.map((prerequisiteId) => entry(prerequisiteId)),
      });
    const prerequisites = async () =>
      Object.fromEntries(
        (await run(inspectCurriculum(maintainer, { curriculumId: newer }))).courses.map(
          (course) => [course.id, course.prerequisites.map(({ id }) => id)],
        ),
      );

    // B needs A already, so C needing B and A needing C are fine alone but not together.
    await run(save("B", "before", ["A"]));
    const saves = await Promise.all([
      result(save("C", "concurrent", ["B"])),
      result(save("A", "before", ["C"])),
    ]);
    const refused = saves.filter((saved) => saved.error !== null);
    expect(refused).toHaveLength(1);
    expect(refused[0]).toMatchObject({ error: "INVALID_INPUT", reason: "cycle" });
    // The message still names the courses, as it does when nobody else is saving.
    expect(refused[0]?.data === null && refused[0].cycle).toHaveLength(4);
    const cWon = saves[0].error === null;
    expect(await prerequisites()).toEqual({
      A: cWon ? [] : [entry("C")],
      B: [entry("A")],
      C: cWon ? [entry("B")] : [],
    });

    // A refused save leaves the course's own prerequisites as they were.
    await run(save("C", "concurrent", []));
    await run(save("A", "before", []));
    await run(save("B", "before", ["C"]));
    const swaps = await Promise.all([
      result(save("B", "before", ["A"])),
      result(save("A", "before", ["B"])),
    ]);
    expect(swaps.filter((saved) => saved.error !== null)).toHaveLength(1);
    const bWon = swaps[0].error === null;
    expect(await prerequisites()).toEqual({
      A: bWon ? [] : [entry("B")],
      B: bWon ? [entry("A")] : [entry("C")],
      C: [],
    });

    // Corequisites may need each other, also when both are saved at once.
    await run(save("A", "before", []));
    await run(save("B", "before", []));
    await Promise.all([run(save("A", "concurrent", ["B"])), run(save("B", "concurrent", ["A"]))]);
    expect(await prerequisites()).toEqual({ A: [entry("B")], B: [entry("A")], C: [] });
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

it("keeps curriculum courses consistent when two moderators edit at once", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await seed(db);
    const { run, result } = databaseRunners(db);
    const maintainer = testActor("maintainer", "maintainer");
    const placement = {
      section: "core" as const,
      label: "Wajib" as const,
      group: "Wajib",
      groupKind: "none" as const,
      semester: 4,
      semesterLabel: "4",
      credits: 2,
      prerequisiteRaw: "-",
      printedPage: null,
      pdfPage: null,
    };
    const placementsOf = async (id: string) =>
      (await run(inspectCurriculum(maintainer, { curriculumId: newer }))).courses.find(
        (course) => course.id === entry(id),
      )?.placements;

    // B has two placements; each moderator removes a different one.
    const remove = (position: number) =>
      result(
        removeCoursePlacement(maintainer, {
          curriculumId: newer,
          curriculumCourseId: entry("B"),
          position,
        }),
      );
    const removals = await Promise.all([remove(0), remove(1)]);
    expect(new Set(removals.map((removal) => removal.error))).toEqual(new Set(["CONFLICT", null]));
    expect(await placementsOf("B")).toHaveLength(1);

    const create = () =>
      result(
        createCurriculumCourse(maintainer, {
          curriculumId: newer,
          id: entry("D"),
          code: "D",
          title: "Baru",
          englishTitle: "New",
          placement,
        }),
      );
    const creations = await Promise.all([create(), create()]);
    expect(new Set(creations.map((creation) => creation.error))).toEqual(
      new Set(["CONFLICT", null]),
    );
    expect(await placementsOf("D")).toHaveLength(1);
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("lets moderators add, edit and remove curriculum courses and placements", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await seed(db);
    const { run, result } = databaseRunners(db);
    const maintainer = testActor("maintainer", "maintainer");
    const placement = {
      section: "core" as const,
      label: "Wajib" as const,
      group: "Wajib",
      groupKind: "none" as const,
      semester: 4,
      semesterLabel: "4",
      credits: 2,
      prerequisiteRaw: "-",
      printedPage: null,
      pdfPage: null,
    };
    const course = (id: string) => ({ curriculumId: newer, curriculumCourseId: entry(id) });
    const opened = async () =>
      (await run(inspectCurriculum(maintainer, { curriculumId: newer }))).courses;

    expect(
      await result(
        createCurriculumCourse(testActor("user", "user"), {
          curriculumId: newer,
          id: entry("D"),
          code: "D",
          title: "Baru",
          englishTitle: "New",
          placement,
        }),
      ),
    ).toEqual({ data: null, error: "FORBIDDEN" });

    // A new course is listed last, with its first placement; IDs are unique within an edition.
    const created = {
      curriculumId: newer,
      id: entry("D"),
      code: "D101",
      title: "Baru",
      englishTitle: "New",
      placement,
    };
    await run(createCurriculumCourse(maintainer, created));
    expect(await result(createCurriculumCourse(maintainer, created))).toEqual({
      data: null,
      error: "CONFLICT",
      reason: "id-taken",
    });
    await run(createCurriculumCourse(maintainer, { ...created, curriculumId: older }));
    const added = (await opened()).at(-1);
    expect(added?.id).toBe(entry("D"));
    expect(added?.placements).toEqual([{ position: 0, ...placement }]);

    await run(
      editCurriculumCourse(maintainer, {
        ...course("D"),
        code: "D102",
        title: "Baru sekali",
        englishTitle: "",
      }),
    );
    expect((await opened()).at(-1)).toMatchObject({ code: "D102", title: "Baru sekali" });

    // Placements: add, replace, and keep at least one.
    await run(
      saveCoursePlacement(maintainer, {
        ...course("D"),
        position: null,
        placement: { ...placement, semester: 6 },
      }),
    );
    await run(
      saveCoursePlacement(maintainer, {
        ...course("D"),
        position: 0,
        placement: { ...placement, credits: 3 },
      }),
    );
    expect(
      (await opened()).at(-1)?.placements.map((row) => [row.position, row.semester, row.credits]),
    ).toEqual([
      [0, 4, 3],
      [1, 6, 2],
    ]);
    await run(removeCoursePlacement(maintainer, { ...course("D"), position: 0 }));
    expect(
      await result(removeCoursePlacement(maintainer, { ...course("D"), position: 1 })),
    ).toEqual({
      data: null,
      error: "CONFLICT",
      reason: "last-placement",
    });
    expect(
      await result(removeCoursePlacement(maintainer, { ...course("D"), position: 7 })),
    ).toEqual({
      data: null,
      error: "NOT_FOUND",
    });

    // Removing a course drops its prerequisite edges both ways; the planning rules' courses stay.
    await run(
      setPrerequisites(maintainer, {
        ...course("B"),
        timing: "before",
        prerequisiteIds: [entry("D")],
      }),
    );
    await run(removeCurriculumCourse(maintainer, course("D")));
    const remaining = await opened();
    expect(remaining.map((row) => row.id)).toEqual([entry("A"), entry("B"), entry("C")]);
    expect(remaining[1]?.prerequisites).toEqual([]);
    expect(await result(removeCurriculumCourse(maintainer, course("C")))).toEqual({
      data: null,
      error: "CONFLICT",
      reason: "in-rules",
    });
    expect(await result(removeCurriculumCourse(maintainer, course("D")))).toEqual({
      data: null,
      error: "NOT_FOUND",
    });
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("refuses every curriculum edit from an account that cannot moderate", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await seed(db);
    const { run, result } = databaseRunners(db);
    const target = { curriculumId: newer, curriculumCourseId: entry("B") };
    const inspected = inspectCurriculum(testActor("maintainer", "maintainer"), {
      curriculumId: newer,
    });
    const before = await run(inspected);
    const [stored] = before.courses[1]?.placements ?? [];
    if (!stored) throw new Error("Course B has a placement.");
    const { position, ...placement } = stored;

    for (const role of [undefined, null, "user"] as const) {
      const actor = testActor("user", role);
      const refused = { data: null, error: "FORBIDDEN" };
      expect(
        await result(
          editCurriculumCourse(actor, { ...target, code: "X", title: "X", englishTitle: "X" }),
        ),
      ).toEqual(refused);
      expect(await result(removeCurriculumCourse(actor, target))).toEqual(refused);
      expect(await result(saveCoursePlacement(actor, { ...target, position, placement }))).toEqual(
        refused,
      );
      expect(await result(removeCoursePlacement(actor, { ...target, position }))).toEqual(refused);
      expect(
        await result(linkCatalogCourse(actor, { ...target, courseId: CourseId.make("DB") })),
      ).toEqual(refused);
      expect(await result(inspectCourseCurricula(actor, CourseId.make("DB")))).toEqual(refused);
    }
    expect(await run(inspected)).toEqual(before);
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("rates each lecturer on the course's own published reviews", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await seed(db);
    const { run } = databaseRunners(db);
    const ana = LecturerId.make("ana");
    const budi = LecturerId.make("budi");
    const citra = LecturerId.make("citra");
    const dbCourse = CourseId.make("DB");
    const otherCourse = CourseId.make("OTHER");
    const review = (
      id: string,
      lecturerId: LecturerId,
      courseId: CourseId,
      score: number,
      status: "published" | "hidden" = "published",
    ) => ({
      id: ReviewId.make(id),
      lecturerId,
      courseId,
      termLabel: "2025/2026 Ganjil",
      authorName: "Anonim",
      clarity: score,
      support: score,
      organization: score,
      body: "Review body that is long enough for the fixture.",
      status,
    });

    await db.batch([
      db
        .insert(courses)
        .values({ id: otherCourse, code: "OTHER", nameId: "Lain", nameEn: "Other" }),
      db.insert(lecturers).values([
        { id: ana, name: "Ana" },
        { id: budi, name: "Budi" },
        { id: citra, name: "Citra" },
      ]),
      db.insert(lecturerCourses).values([
        { lecturerId: ana, courseId: dbCourse },
        { lecturerId: budi, courseId: dbCourse },
        { lecturerId: citra, courseId: dbCourse },
      ]),
      db.insert(reviews).values([
        // Ana has reviews in both courses.
        review("ana-db", ana, dbCourse, 2),
        review("ana-other", ana, otherCourse, 5),
        // Budi teaches this course but was only reviewed for the other one, more often than Ana.
        review("budi-other-1", budi, otherCourse, 5),
        review("budi-other-2", budi, otherCourse, 5),
        review("budi-other-3", budi, otherCourse, 5),
        // Citra has a hidden review for this course beside two published ones.
        review("citra-db-1", citra, dbCourse, 4),
        review("citra-db-2", citra, dbCourse, 3),
        review("citra-db-hidden", citra, dbCourse, 1, "hidden"),
      ]),
    ]);
    await run(
      linkCatalogCourse(testActor("maintainer", "maintainer"), {
        curriculumId: newer,
        curriculumCourseId: entry("B"),
        courseId: dbCourse,
      }),
    );

    expect((await run(getCourseDetails(newer, entry("B")))).lecturers).toEqual([
      { id: citra, name: "Citra", reviewCount: 2, overallAverage: 3.5 },
      { id: ana, name: "Ana", reviewCount: 1, overallAverage: 2 },
      { id: budi, name: "Budi", reviewCount: 0, overallAverage: null },
    ]);
  } finally {
    await platform.dispose();
  }
}, 30_000);

it("returns syllabus and relevant active lecturers for a curriculum course", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await seed(db);
    const { run } = databaseRunners(db);
    const maintainer = testActor("maintainer", "maintainer");
    const ana = LecturerId.make("ana");
    const budi = LecturerId.make("budi");
    const citra = LecturerId.make("citra");
    const gone = LecturerId.make("gone");
    const dbCourse = CourseId.make("DB");

    await db.batch([
      db.insert(lecturers).values([
        { id: ana, name: "Ana" },
        { id: budi, name: "Budi" },
        { id: citra, name: "Citra" },
        { id: gone, name: "Gone", deletedAt: new Date(0) },
      ]),
      db.insert(lecturerCourses).values([
        { lecturerId: ana, courseId: dbCourse },
        { lecturerId: gone, courseId: dbCourse },
      ]),
      db.insert(reviews).values([
        {
          id: ReviewId.make("rev-1"),
          lecturerId: budi,
          courseId: dbCourse,
          termLabel: "2025/2026 Ganjil",
          authorName: "Anonim",
          clarity: 4,
          support: 5,
          organization: 3,
          body: "Review body that is long enough for the fixture.",
          status: "published",
        },
        {
          id: ReviewId.make("rev-2"),
          lecturerId: citra,
          courseId: dbCourse,
          termLabel: "2025/2026 Ganjil",
          authorName: "Anonim",
          clarity: 5,
          support: 5,
          organization: 5,
          body: "Pending review should not include Citra.",
          status: "pending",
        },
      ]),
    ]);

    // Unlinked course has no lecturers.
    expect(await run(getCourseDetails(newer, entry("B")))).toEqual({
      courseId: null,
      syllabus: null,
      lecturers: [],
    });

    await run(
      linkCatalogCourse(maintainer, {
        curriculumId: newer,
        curriculumCourseId: entry("B"),
        courseId: dbCourse,
      }),
    );

    // Includes both assigned (Ana) and reviewed (Budi) active lecturers, ordered by review count.
    expect(await run(getCourseDetails(newer, entry("B")))).toEqual({
      courseId: dbCourse,
      syllabus: null,
      lecturers: [
        { id: budi, name: "Budi", reviewCount: 1, overallAverage: 4 },
        { id: ana, name: "Ana", reviewCount: 0, overallAverage: null },
      ],
    });
  } finally {
    await platform.dispose();
  }
}, 30_000);
