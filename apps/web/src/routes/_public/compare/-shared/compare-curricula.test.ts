import { describe, expect, test } from "bun:test";
import { CourseId } from "@g13/domain/courses";
import { CurriculumCourseId, CurriculumId } from "@g13/domain/curricula";
import type {
  CurriculumCourse,
  CurriculumEdition,
  Placement,
  PrerequisiteRelation,
} from "@g13/domain/curricula";
import { emptyAcademicRules, seededCurriculumCatalog } from "@/test/curricula";
import {
  compareCurriculumEditions,
  filterComparisonEntries,
  selectComparisonPair,
} from "./compare-curricula";

const cid = CourseId.make;
const ccid = CurriculumCourseId.make;

function makePlacement(overrides: Partial<Placement> = {}): Placement {
  return {
    section: "core",
    label: "Wajib",
    group: "Wajib",
    groupKind: "none",
    semester: 2,
    semesterLabel: "2",
    credits: 3,
    prerequisiteRaw: "-",
    printedPage: null,
    pdfPage: null,
    ...overrides,
  };
}

function makeCourse(
  id: string,
  overrides: Omit<Partial<CurriculumCourse>, "id" | "courseId"> & {
    courseId?: string | null;
  } = {},
): CurriculumCourse {
  const { courseId, ...rest } = overrides;
  return {
    id: ccid(id),
    ...(courseId === undefined ? null : { courseId: courseId === null ? null : cid(courseId) }),
    code: id,
    title: `Mata kuliah ${id}`,
    englishTitle: `Course ${id}`,
    placements: [makePlacement()],
    ...rest,
  };
}

function makeEdition(
  id: string,
  courses: CurriculumCourse[],
  relations: { source: string; target: string; timing?: "before" | "concurrent" }[] = [],
): CurriculumEdition {
  return {
    curriculum: {
      id: CurriculumId.make(id),
      edition: `Kurikulum ${id}`,
      all: courses,
      core: courses.filter((course) => course.placements.some((p) => p.section === "core")),
      electives: courses.filter((course) => course.placements.some((p) => p.section !== "core")),
      groups: [],
      requiredCredits: 100,
      totalCredits: 144,
      summary: "",
      sourceTitle: `Source ${id}`,
      sourceUrl: null,
      readingNotes: [],
    },
    rules: emptyAcademicRules(),
    relations: relations.map((relation): PrerequisiteRelation => ({
      source: ccid(relation.source),
      target: ccid(relation.target),
      timing: relation.timing ?? "before",
    })),
  };
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

describe("compareCurriculumEditions", () => {
  test("classifies added, removed, unchanged, and unlinked courses", () => {
    const previous = makeEdition("2021", [
      makeCourse("OLD1", {
        courseId: "SAME",
        code: "CS101",
        title: "Algoritma",
        englishTitle: "Algorithms",
      }),
      makeCourse("DROP1", {
        courseId: "DROP1",
        code: "CS102",
        title: "Kimia",
        englishTitle: "Chemistry",
      }),
      makeCourse("SLOT1", { courseId: null, code: "", title: "Slot Pilihan 1", englishTitle: "" }),
    ]);
    const next = makeEdition("2026", [
      makeCourse("NEW1", {
        courseId: "SAME",
        code: "CS101",
        title: "Algoritma",
        englishTitle: "Algorithms",
      }),
      makeCourse("ADD1", {
        courseId: "ADD1",
        code: "CS201",
        title: "Agentik",
        englishTitle: "Agentic AI",
      }),
      makeCourse("ACT1", {
        courseId: null,
        code: "CS299",
        title: "Kerja Praktik",
        englishTitle: "Internship",
      }),
    ]);

    const result = compareCurriculumEditions(previous, next);
    expect(result.counts).toEqual({
      all: 5,
      added: 2,
      removed: 2,
      changed: 0,
      unchanged: 1,
      ambiguous: 0,
      unlinked: 2,
    });
    expect(result.unchanged[0]).toMatchObject({
      matchMethod: "course_id",
      previous: { id: ccid("OLD1") },
      next: { id: ccid("NEW1") },
      changedFields: [],
    });
    expect(result.removed.find((entry) => entry.previous.id === ccid("SLOT1"))?.isUnlinked).toBe(
      true,
    );
    expect(result.removed.find((entry) => entry.previous.id === ccid("DROP1"))?.isUnlinked).toBe(
      false,
    );
    expect(result.added.find((entry) => entry.next.id === ccid("ACT1"))?.isUnlinked).toBe(true);
  });
});

describe("compareCurriculumEditions (field changes)", () => {
  test("detects code, title, SKS, semester, category/WM, and prerequisite changes", () => {
    const previous = makeEdition(
      "2021",
      [
        makeCourse("PROG21", {
          courseId: "PROG",
          code: "MII21-1201",
          title: "Pemrograman",
          englishTitle: "Programming",
        }),
        makeCourse("DB21", {
          courseId: "DB",
          code: "MII21-2501",
          title: "Basis Data",
          englishTitle: "Database",
        }),
        makeCourse("STAT21", {
          courseId: "STAT",
          code: "MII21-1007",
          title: "Statistika",
          englishTitle: "Statistics",
        }),
        makeCourse("GFX21", {
          courseId: "GFX",
          code: "MII21-2205",
          title: "Grafika",
          englishTitle: "Graphics",
          placements: [
            makePlacement({
              section: "elective",
              label: "Mata kuliah pilihan",
              group: "Pilihan",
              groupKind: "elective",
              semester: 4,
              semesterLabel: "4",
              credits: 2,
              prerequisiteRaw: "Minimal 60 SKS",
            }),
          ],
        }),
        makeCourse("LAB21", {
          courseId: "LAB",
          code: "MII21-2502",
          title: "Praktikum BD",
          englishTitle: "DB Lab",
        }),
      ],
      [
        // GFX21 requires PROG (renamed code in 2026 -> NOT a prerequisite change) and STAT (removed in 2026).
        { source: "PROG21", target: "GFX21", timing: "before" },
        { source: "STAT21", target: "GFX21", timing: "before" },
        // LAB21 takes DB concurrently in 2021, before in 2026.
        { source: "DB21", target: "LAB21", timing: "concurrent" },
      ],
    );
    const next = makeEdition(
      "2026",
      [
        makeCourse("PROG26", {
          courseId: "PROG",
          code: "PAKF262105",
          title: "Pemrograman",
          englishTitle: "Programming",
        }),
        makeCourse("DB26", {
          courseId: "DB",
          code: "PACS262301",
          title: "Basis Data",
          englishTitle: "Database",
        }),
        makeCourse("STAT26", {
          courseId: "STAT",
          code: "PACS262206",
          title: "Statistika",
          englishTitle: "Statistics",
        }),
        makeCourse("GFX26", {
          courseId: "GFX",
          code: "PACS262303",
          title: "Grafika Komputer",
          englishTitle: "Computer Graphics",
          placements: [
            makePlacement({
              section: "interest",
              label: "Wajib minat (WM)",
              group: "Komputasi Cerdas",
              groupKind: "interest",
              semester: 3,
              semesterLabel: "3",
              credits: 3,
              prerequisiteRaw: "Minimal 72 SKS",
            }),
          ],
        }),
        makeCourse("LAB26", {
          courseId: "LAB",
          code: "PACS262312",
          title: "Praktikum BD",
          englishTitle: "DB Lab",
        }),
      ],
      [
        { source: "PROG26", target: "GFX26", timing: "before" },
        { source: "DB26", target: "GFX26", timing: "before" },
        { source: "DB26", target: "LAB26", timing: "before" },
      ],
    );

    const result = compareCurriculumEditions(previous, next);
    const gfx = result.changed.find((entry) => entry.next.id === ccid("GFX26"));
    expect(gfx?.changedFields).toEqual([
      "code",
      "title",
      "credits",
      "semester",
      "category",
      "prerequisites",
    ]);
    expect(gfx?.diff.code).toEqual({ before: "MII21-2205", after: "PACS262303" });
    expect(gfx?.diff.title).toEqual({ before: "Grafika", after: "Grafika Komputer" });
    expect(gfx?.diff.englishTitle).toEqual({ before: "Graphics", after: "Computer Graphics" });
    expect(gfx?.diff.credits).toEqual({ before: [2], after: [3] });
    expect(gfx?.diff.semester).toEqual({ before: ["4"], after: ["3"] });
    expect(gfx?.diff.category).toEqual({
      before: { labels: ["Mata kuliah pilihan"], sections: ["elective"] },
      after: { labels: ["Wajib minat (WM)"], sections: ["interest"] },
    });
    // PROG stayed matched across code rename, so only STAT removed and DB added!
    expect(gfx?.diff.prerequisites?.removed.map((item) => item.id)).toEqual(["STAT21"]);
    expect(gfx?.diff.prerequisites?.added.map((item) => item.id)).toEqual(["DB26"]);
    expect(gfx?.diff.prerequisites?.timingChanged).toEqual([]);
    expect(gfx?.diff.prerequisites?.rawRemoved).toEqual(["Minimal 60 SKS"]);
    expect(gfx?.diff.prerequisites?.rawAdded).toEqual(["Minimal 72 SKS"]);

    const lab = result.changed.find((entry) => entry.next.id === ccid("LAB26"));
    expect(lab?.changedFields).toEqual(["code", "prerequisites"]);
    expect(lab?.diff.prerequisites?.timingChanged).toHaveLength(1);
    expect(lab?.diff.prerequisites?.timingChanged[0]?.previous.timing).toBe("concurrent");
    expect(lab?.diff.prerequisites?.timingChanged[0]?.next.timing).toBe("before");

    // PROG only changed code (and its prerequisite didn't change).
    const prog = result.changed.find((entry) => entry.next.id === ccid("PROG26"));
    expect(prog?.changedFields).toEqual(["code"]);
  });
});

describe("compareCurriculumEditions (ambiguous and explicit matching)", () => {
  test("refuses ambiguous matches for duplicate courseId, duplicate code, conflicting courseId, and shared title", () => {
    const previous = makeEdition("2021", [
      // Duplicate shared courseId (2-to-1)
      makeCourse("CERT-A", { courseId: "CERT", code: "MII-38", title: "Sertifikasi 1" }),
      makeCourse("CERT-B", { courseId: "CERT", code: "MII-38", title: "Sertifikasi 2" }),
      // Duplicate code without courseId
      makeCourse("DUP-1", { courseId: null, code: "EL-100", title: "Topik A" }),
      makeCourse("DUP-2", { courseId: null, code: "EL-100", title: "Topik B" }),
      // Conflicting courseId with exact same code
      makeCourse("CONF-21", { courseId: "CID-21", code: "SAME-CODE", title: "Alpha" }),
      // Title-only overlap (unlinked in 2021)
      makeCourse("AGAMA-21", {
        courseId: null,
        code: "",
        title: "Agama",
        englishTitle: "Religion",
      }),
      // Valid exact-code fallback when neither side has a conflicting courseId
      makeCourse("CODE-21", {
        courseId: null,
        code: "UNU-1",
        title: "Pancasila",
        englishTitle: "Pancasila",
      }),
    ]);
    const next = makeEdition("2026", [
      makeCourse("CERT-26", { courseId: "CERT", code: "PACS-CERT", title: "Sertifikasi" }),
      makeCourse("DUP-26", { courseId: null, code: "EL-100", title: "Topik Baru" }),
      makeCourse("CONF-26", { courseId: "CID-26", code: "SAME-CODE", title: "Beta" }),
      makeCourse("AGAMA-26", {
        courseId: "UNKU-X",
        code: "UNKU-X",
        title: "Agama",
        englishTitle: "Religion",
      }),
      makeCourse("CODE-26", {
        courseId: null,
        code: "unu-1",
        title: "Pancasila",
        englishTitle: "Pancasila",
      }),
    ]);

    const result = compareCurriculumEditions(previous, next);
    expect(result.unchanged).toHaveLength(0);
    expect(result.changed).toHaveLength(1);
    expect(result.changed[0]?.matchMethod).toBe("code");
    expect(result.changed[0]?.changedFields).toEqual(["code"]);
    expect(result.changed[0]?.previous.id).toBe(ccid("CODE-21"));
    expect(result.changed[0]?.next.id).toBe(ccid("CODE-26"));

    const removedIssue = (id: string) =>
      result.removed.find((entry) => entry.previous.id === ccid(id))?.matchIssue;
    const addedIssue = (id: string) =>
      result.added.find((entry) => entry.next.id === ccid(id))?.matchIssue;

    expect(removedIssue("CERT-A")?.reason).toBe("shared_course_id");
    expect(removedIssue("CERT-B")?.reason).toBe("shared_course_id");
    expect(addedIssue("CERT-26")?.reason).toBe("shared_course_id");
    expect(addedIssue("CERT-26")?.candidates.map((c) => c.id)).toEqual(["CERT-A", "CERT-B"]);

    expect(removedIssue("DUP-1")?.reason).toBe("shared_code");
    expect(removedIssue("DUP-2")?.reason).toBe("shared_code");
    expect(addedIssue("DUP-26")?.reason).toBe("shared_code");

    expect(removedIssue("CONF-21")?.reason).toBe("conflicting_course_id");
    expect(addedIssue("CONF-26")?.reason).toBe("conflicting_course_id");

    expect(removedIssue("AGAMA-21")?.reason).toBe("shared_title");
    expect(addedIssue("AGAMA-26")?.reason).toBe("shared_title");
    expect(result.counts.ambiguous).toBe(10);
  });

  test("supports explicit 1-to-1 equivalences and flags duplicate explicit entries", () => {
    const previous = makeEdition("2021", [
      makeCourse("A1", { courseId: null, code: "OLD-A", title: "Satu" }),
      makeCourse("M1", { courseId: null, code: "OLD-M1", title: "Statistika 1" }),
      makeCourse("M2", { courseId: null, code: "OLD-M2", title: "Statistika 2" }),
    ]);
    const next = makeEdition("2026", [
      makeCourse("A2", { courseId: null, code: "NEW-A", title: "Satu Baru" }),
      makeCourse("M3", { courseId: null, code: "NEW-M", title: "Probstat" }),
    ]);

    const result = compareCurriculumEditions(previous, next, {
      explicitEquivalences: [
        { fromId: "A1", toId: "A2", note: "Surat keputusan prodi" },
        { fromId: "M1", toId: "M3" },
        { fromId: "M2", toId: "M3" },
      ],
    });
    expect(result.changed).toHaveLength(1);
    expect(result.changed[0]).toMatchObject({
      matchMethod: "explicit",
      equivalenceNote: "Surat keputusan prodi",
      previous: { id: ccid("A1") },
      next: { id: ccid("A2") },
    });
    expect(result.removed.map((e) => e.matchIssue?.reason)).toEqual([
      "duplicate_explicit",
      "duplicate_explicit",
    ]);
    expect(result.added[0]?.matchIssue?.reason).toBe("duplicate_explicit");
  });
});

describe("compareCurriculumEditions (filtering, immutability, and seeded data)", () => {
  test("does not mutate frozen input editions", () => {
    const previous = deepFreeze(
      makeEdition(
        "2021",
        [
          makeCourse("B", {
            courseId: "B",
            placements: [
              makePlacement({ semester: 5, semesterLabel: "5", credits: 4 }),
              makePlacement({ semester: 3, semesterLabel: "3", credits: 2 }),
            ],
          }),
          makeCourse("A", { courseId: "A" }),
        ],
        [{ source: "A", target: "B", timing: "before" }],
      ),
    );
    const next = deepFreeze(
      makeEdition(
        "2026",
        [
          makeCourse("A", { courseId: "A" }),
          makeCourse("B", {
            courseId: "B",
            placements: [makePlacement({ semester: 4, semesterLabel: "4", credits: 3 })],
          }),
        ],
        [],
      ),
    );

    const result = compareCurriculumEditions(previous, next);
    expect(result.counts.changed).toBe(1);
    expect(result.counts.unchanged).toBe(1);
  });

  test("filters by status, flag, changed field, and search query", () => {
    const previous = makeEdition("2021", [
      makeCourse("DB21", {
        courseId: "DB",
        code: "MII21-2501",
        title: "Basis Data",
        englishTitle: "Database",
      }),
      makeCourse("AG21", { courseId: null, code: "", title: "Agama", englishTitle: "Religion" }),
    ]);
    const next = makeEdition("2026", [
      makeCourse("DB26", {
        courseId: "DB",
        code: "PACS262301",
        title: "Basis Data",
        englishTitle: "Database",
        placements: [makePlacement({ credits: 4 })],
      }),
      makeCourse("AG26", {
        courseId: "UNKU",
        code: "UNKU",
        title: "Agama",
        englishTitle: "Religion",
      }),
    ]);
    const { entries } = compareCurriculumEditions(previous, next);

    expect(
      filterComparisonEntries(entries, {
        filter: "changed",
        field: "credits",
        query: "pacs262301",
        language: "id",
      }),
    ).toHaveLength(1);
    expect(
      filterComparisonEntries(entries, {
        filter: "changed",
        field: "semester",
        query: "",
        language: "id",
      }),
    ).toHaveLength(0);
    expect(
      filterComparisonEntries(entries, {
        filter: "ambiguous",
        field: "all",
        query: "religion",
        language: "en",
      }),
    ).toHaveLength(2);
    expect(
      filterComparisonEntries(entries, {
        filter: "unlinked",
        field: "all",
        query: "",
        language: "id",
      }),
    ).toHaveLength(1);
  });

  test("compares the seeded 2021 and 2026 editions conservatively", async () => {
    const catalog = await seededCurriculumCatalog();
    const pair = selectComparisonPair(catalog);
    expect(pair).not.toBeNull();
    if (!pair) return;

    const comparison = compareCurriculumEditions(pair.previous, pair.next);
    expect(comparison.previousEdition.totalCourses).toBe(171);
    expect(comparison.nextEdition.totalCourses).toBe(108);
    expect(comparison.counts.changed + comparison.counts.unchanged).toBe(46);
    expect(comparison.counts.removed).toBe(171 - 46);
    expect(comparison.counts.added).toBe(108 - 46);
    expect(comparison.counts.ambiguous).toBeGreaterThanOrEqual(2);
    expect(comparison.counts.unlinked).toBeGreaterThan(10);

    // Algoritma dan Struktur Data's prerequisite (Pemrograman) only changed code, not identity.
    const asd = comparison.changed.find((entry) => entry.next.id === ccid("PACS262201"));
    expect(asd?.changedFields).not.toContain("prerequisites");

    // Agama is unlinked in 2021 and flagged honestly instead of silently merged.
    const agama21 = comparison.removed.find((entry) => entry.previous.id === ccid("2021-agama"));
    expect(agama21?.isUnlinked).toBe(true);
    expect(agama21?.matchIssue?.reason).toBe("shared_title");
  }, 60_000);
});
