import { expect, test } from "bun:test";
import { CurriculumCourseId } from "@g13/domain/curricula";
import { seededCurriculumCatalog, seededEdition } from "@/test/curricula";
import {
  calculatePlannedCredits,
  checkPrerequisites,
  evaluateCreditLimit,
  parseSksLimit,
  validatePrintReadiness,
} from "./checks";
import {
  courseByIdMap,
  isPlaceholderSlot,
  pickableCourses,
  searchPickableCourses,
} from "./courses";
import {
  ACTIVE_EDITION_STORAGE_KEY,
  ROADMAP_STORAGE_KEY,
  addHistoryEntry,
  addPlannedCourse,
  applyImportedPassedCourses,
  clearDraft,
  draftStorageKey,
  emptyDraft,
  missingCatalogCourseIds,
  readActiveEditionId,
  readDraft,
  readPassedCoursesFromRoadmap,
  removeHistoryEntry,
  removePlannedCourse,
  sanitizeDraft,
  updateHistoryStatus,
  writeActiveEditionId,
  writeDraft,
} from "./draft";
import type { StorageLike } from "./draft";

const catalog = await seededCurriculumCatalog();
const edition2021 = await seededEdition("2021");
const edition2026 = await seededEdition("2026");

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike & {
  data: Map<string, string>;
} {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

function createThrowingStorage(): StorageLike {
  return {
    getItem: () => {
      throw new Error("SecurityError");
    },
    setItem: () => {
      throw new Error("QuotaExceededError");
    },
    removeItem: () => {
      throw new Error("SecurityError");
    },
  };
}

test("course picker excludes generic placeholder slots while keeping named choices and all terms", () => {
  const courses2021 = pickableCourses(edition2021);
  expect(courses2021.some((course) => course.id.startsWith("2021-slot-"))).toBe(false);
  expect(courses2021.every((course) => !isPlaceholderSlot(course))).toBe(true);
  // Named choice slot (Agama) remains selectable.
  expect(courses2021.some((course) => course.id === "2021-agama")).toBe(true);
  // Both odd and even courses stay selectable regardless of term.
  const oddCourse = edition2021.curriculum.all.find((course) =>
    course.placements.some((placement) => placement.semester === 1),
  );
  const evenCourse = edition2021.curriculum.all.find((course) =>
    course.placements.some((placement) => placement.semester === 2),
  );
  expect(oddCourse && courses2021.some((course) => course.id === oddCourse.id)).toBe(true);
  expect(evenCourse && courses2021.some((course) => course.id === evenCourse.id)).toBe(true);

  const byCode = searchPickableCourses(edition2026, "PAKF262103");
  expect(byCode[0]?.id).toBe(CurriculumCourseId.make("PAKF262103"));
  expect(
    searchPickableCourses(edition2021, "Mata Kuliah Pilihan").every((c) => !isPlaceholderSlot(c)),
  ).toBe(true);
});

test("duplicate prevention blocks repeats within each list while allowing a history course once in the plan", () => {
  const base = emptyDraft();
  const firstHistory = addHistoryEntry(base, "MII21-1201", "not_passed");
  expect(firstHistory.added).toBe(true);
  const dupHistory = addHistoryEntry(firstHistory.draft, "MII21-1201", "passed");
  expect(dupHistory.added).toBe(false);
  expect(dupHistory.draft.history).toHaveLength(1);
  expect(dupHistory.draft.history[0]?.status).toBe("not_passed");

  // Same course may appear once in the upcoming plan (e.g. retaking it).
  const firstPlan = addPlannedCourse(dupHistory.draft, "MII21-1201");
  expect(firstPlan.added).toBe(true);
  const dupPlan = addPlannedCourse(firstPlan.draft, "MII21-1201");
  expect(dupPlan.added).toBe(false);
  expect(dupPlan.draft.plannedCourseIds).toEqual(["MII21-1201"]);

  const updated = updateHistoryStatus(dupPlan.draft, "MII21-1201", "in_progress");
  expect(updated.history[0]?.status).toBe("in_progress");
  expect(removeHistoryEntry(updated, "MII21-1201").history).toHaveLength(0);
  expect(removePlannedCourse(updated, "MII21-1201").plannedCourseIds).toHaveLength(0);
});

test("SKS calculation marks unknown and missing courses as partial subtotal instead of zero", () => {
  const byId = courseByIdMap(edition2021);
  const unknownCourseId = "2021-elective-sertifikasi-untuk-pemula-asisten-108";
  expect(byId.has(unknownCourseId)).toBe(true);

  const knownOnly = calculatePlannedCredits(["MII21-1201", "MII21-1203"], byId);
  expect(knownOnly.isPartial).toBe(false);
  expect(knownOnly.unknownCourseIds).toEqual([]);
  expect(knownOnly.missingCourseIds).toEqual([]);
  expect(knownOnly.knownCredits).toBe(6);

  const withUnknown = calculatePlannedCredits(["MII21-1201", unknownCourseId], byId);
  expect(withUnknown.isPartial).toBe(true);
  expect(withUnknown.knownCredits).toBe(3);
  expect(withUnknown.unknownCourseIds).toEqual([unknownCourseId]);
  expect(withUnknown.missingCourseIds).toEqual([]);
  expect(withUnknown.items.find((item) => item.courseId === unknownCourseId)?.credits).toBeNull();

  const withMissing = calculatePlannedCredits(["MII21-1201", "removed-course-id"], byId);
  expect(withMissing.isPartial).toBe(true);
  expect(withMissing.knownCredits).toBe(3);
  expect(withMissing.missingCourseIds).toEqual(["removed-course-id"]);
  expect(withMissing.unknownCourseIds).toEqual(["removed-course-id"]);
});

test("SKS limit validation never infers a limit and flags over-limit and partial checks", () => {
  expect(parseSksLimit("")).toEqual({ kind: "empty" });
  expect(parseSksLimit("   ")).toEqual({ kind: "empty" });
  expect(parseSksLimit("24")).toEqual({ kind: "valid", value: 24 });
  for (const invalid of ["0", "-4", "18.5", "abc", "20 sks"]) {
    expect(parseSksLimit(invalid)).toEqual({ kind: "invalid" });
  }

  const byId = courseByIdMap(edition2021);
  const full = calculatePlannedCredits(["MII21-1201", "MII21-1203"], byId); // 6 SKS
  expect(evaluateCreditLimit(full, "")).toEqual({
    limit: { kind: "empty" },
    exceedsLimit: false,
    incompleteCheck: false,
  });
  expect(evaluateCreditLimit(full, "5")).toEqual({
    limit: { kind: "valid", value: 5 },
    exceedsLimit: true,
    incompleteCheck: false,
  });
  expect(evaluateCreditLimit(full, "6")).toEqual({
    limit: { kind: "valid", value: 6 },
    exceedsLimit: false,
    incompleteCheck: false,
  });

  const partial = calculatePlannedCredits(
    ["MII21-1201", "2021-elective-sertifikasi-untuk-pemula-asisten-108"],
    byId,
  );
  expect(evaluateCreditLimit(partial, "20")).toEqual({
    limit: { kind: "valid", value: 20 },
    exceedsLimit: false,
    incompleteCheck: true,
  });
  expect(evaluateCreditLimit(partial, "2")).toEqual({
    limit: { kind: "valid", value: 2 },
    exceedsLimit: true,
    incompleteCheck: true,
  });
});

test("advisory checks distinguish passed, in progress, not passed, and missing for before prerequisites", () => {
  const beforeEdge = edition2021.relations.find((relation) => relation.timing === "before");
  if (!beforeEdge) throw new Error("Expected at least one before relation in 2021.");

  expect(
    checkPrerequisites(
      edition2021,
      [beforeEdge.target],
      [{ courseId: beforeEdge.source, status: "passed" }],
    ).warnings,
  ).toEqual([]);

  const inProgress = checkPrerequisites(
    edition2021,
    [beforeEdge.target],
    [{ courseId: beforeEdge.source, status: "in_progress" }],
  ).warnings;
  expect(inProgress).toMatchObject([
    {
      prerequisiteId: beforeEdge.source,
      courseId: beforeEdge.target,
      timing: "before",
      status: "in_progress",
      alsoInUpcomingPlan: false,
    },
  ]);

  const notPassed = checkPrerequisites(
    edition2021,
    [beforeEdge.target],
    [{ courseId: beforeEdge.source, status: "not_passed" }],
  ).warnings;
  expect(notPassed).toMatchObject([{ status: "not_passed", alsoInUpcomingPlan: false }]);

  const missing = checkPrerequisites(edition2021, [beforeEdge.target], []).warnings;
  expect(missing).toMatchObject([{ status: "missing", alsoInUpcomingPlan: false }]);

  // Selecting both in the upcoming plan does NOT clear a `before` warning.
  const bothPlanned = checkPrerequisites(
    edition2021,
    [beforeEdge.source, beforeEdge.target],
    [],
  ).warnings;
  expect(
    bothPlanned.find(
      (warning) =>
        warning.courseId === beforeEdge.target && warning.prerequisiteId === beforeEdge.source,
    ),
  ).toMatchObject({
    timing: "before",
    status: "missing",
    alsoInUpcomingPlan: true,
  });
});

test("advisory checks honor concurrent prerequisites in the upcoming plan and expose raw unresolved rules", () => {
  const concurrentEdge = edition2021.relations.find((relation) => relation.timing === "concurrent");
  if (!concurrentEdge) throw new Error("Expected at least one concurrent relation in 2021.");

  // Concurrent link is satisfied when both are in the upcoming plan.
  const withBoth = checkPrerequisites(
    edition2021,
    [concurrentEdge.source, concurrentEdge.target],
    [],
  ).warnings;
  expect(
    withBoth.some(
      (warning) =>
        warning.courseId === concurrentEdge.target &&
        warning.prerequisiteId === concurrentEdge.source,
    ),
  ).toBe(false);

  // Without source in history or upcoming plan, it warns.
  const targetOnly = checkPrerequisites(edition2021, [concurrentEdge.target], []).warnings;
  expect(
    targetOnly.find(
      (warning) =>
        warning.courseId === concurrentEdge.target &&
        warning.prerequisiteId === concurrentEdge.source,
    ),
  ).toMatchObject({ timing: "concurrent", status: "missing", alsoInUpcomingPlan: false });

  // Unresolved rules like credit minimums stay visible for manual confirmation.
  const sksCourse = edition2026.curriculum.all.find((course) =>
    course.placements.some((placement) => placement.prerequisiteRaw.toLowerCase().includes("sks")),
  );
  if (!sksCourse) throw new Error("Expected a 2026 course with an SKS prerequisite rule.");
  const notices = checkPrerequisites(edition2026, [sksCourse.id], []).manualNotices;
  expect(notices.some((notice) => notice.rawText.toLowerCase().includes("sks"))).toBe(true);
});

test("draft storage isolates editions, migrates legacy shapes, strips unexpected fields, and recovers gracefully", () => {
  const storage = createMemoryStorage();
  const draft2021: ReturnType<typeof emptyDraft> = {
    version: 1,
    academicYear: "2026/2027",
    semester: "Gasal",
    sksLimit: "22",
    history: [{ courseId: "MII21-1201", status: "passed" }],
    plannedCourseIds: ["MII21-1203"],
  };
  const draft2026: ReturnType<typeof emptyDraft> = {
    version: 1,
    academicYear: "2026/2027",
    semester: "Genap",
    sksLimit: "",
    history: [{ courseId: "PAKF262103", status: "in_progress" }],
    plannedCourseIds: ["PACS262203"],
  };

  expect(writeDraft("2021", draft2021, storage)).toBe(true);
  expect(writeDraft("2026", draft2026, storage)).toBe(true);
  expect(writeActiveEditionId("2021", storage)).toBe(true);
  expect(readActiveEditionId(storage)).toBe("2021");

  expect(readDraft("2021", storage).draft).toEqual(draft2021);
  expect(readDraft("2026", storage).draft).toEqual(draft2026);

  // Clearing 2021 preserves 2026.
  expect(clearDraft("2021", storage)).toBe(true);
  expect(readDraft("2021", storage).draft).toEqual(emptyDraft());
  expect(readDraft("2026", storage).draft).toEqual(draft2026);

  // Migrates unversioned object, deduplicates, and strips extra/sensitive fields.
  const migrated = sanitizeDraft({
    academicYear: "2025/2026",
    semester: "Gasal",
    sksLimit: "24",
    nim: "22/123456/PA/12345",
    name: "Secret",
    history: [
      { courseId: "MII21-1201", status: "passed", grade: "A" },
      { courseId: "MII21-1201", status: "not_passed" },
      { courseId: "MII21-1203", status: "invalid_status" },
    ],
    plannedCourseIds: ["MII21-1203", "MII21-1203", 123],
  });
  expect(migrated).toEqual({
    version: 1,
    academicYear: "2025/2026",
    semester: "Gasal",
    sksLimit: "24",
    history: [{ courseId: "MII21-1201", status: "passed" }],
    plannedCourseIds: ["MII21-1203"],
  });
  expect(sanitizeDraft({ version: 99, academicYear: "2026/2027" })).toBeNull();
  expect(sanitizeDraft(["not-an-object"])).toBeNull();

  // Corrupt JSON recovers and deletes the broken key.
  storage.data.set(draftStorageKey("2021"), "{bad json");
  expect(readDraft("2021", storage)).toEqual({
    draft: emptyDraft(),
    storageUnavailable: false,
    recoveredCorrupt: true,
  });
  expect(storage.data.has(draftStorageKey("2021"))).toBe(false);

  // Unavailable storage degrades gracefully.
  const broken = createThrowingStorage();
  expect(readDraft("2026", broken)).toEqual({
    draft: emptyDraft(),
    storageUnavailable: true,
    recoveredCorrupt: false,
  });
  expect(writeDraft("2026", draft2026, broken)).toBe(false);
  expect(clearDraft("2026", broken)).toBe(false);
  expect(readActiveEditionId(broken)).toBeNull();
  expect(writeActiveEditionId("2026", broken)).toBe(false);

  // Tracks missing catalog courses across history and plan.
  expect(
    missingCatalogCourseIds(
      {
        ...emptyDraft(),
        history: [
          { courseId: "MII21-1201", status: "passed" },
          { courseId: "deleted-a", status: "not_passed" },
        ],
        plannedCourseIds: ["deleted-b", "deleted-a"],
      },
      courseByIdMap(edition2021),
    ),
  ).toEqual(["deleted-a", "deleted-b"]);

  storage.data.set(ACTIVE_EDITION_STORAGE_KEY, "   ");
  expect(readActiveEditionId(storage)).toBeNull();
});

test("optional Roadmap import reads passed courses for matching edition without overwriting existing statuses", () => {
  const storage = createMemoryStorage();
  expect(readPassedCoursesFromRoadmap(edition2026, catalog, storage)).toEqual({
    status: "no_saved",
  });
  expect(readPassedCoursesFromRoadmap(edition2026, catalog, createThrowingStorage())).toEqual({
    status: "storage_unavailable",
  });

  storage.data.set(
    ROADMAP_STORAGE_KEY,
    JSON.stringify({
      kurikulum: "2026",
      minat: "Analisis Data",
      iup: "tidak",
      magang: "tidak",
      lulus: 8,
      semesterPaparan: 6,
      semester: 3,
      selesai: { PACS262422: true, PAKF262103: false },
    }),
  );
  expect(readPassedCoursesFromRoadmap(edition2021, catalog, storage)).toEqual({
    status: "wrong_edition",
  });

  const imported = readPassedCoursesFromRoadmap(edition2026, catalog, storage);
  expect(imported.status).toBe("ok");
  if (imported.status !== "ok") return;
  expect(imported.courseIds).toContain("PACS262422");
  expect(imported.courseIds).not.toContain("PAKF262103");

  const existing = addHistoryEntry(emptyDraft(), "PACS262422", "in_progress").draft;
  const applied = applyImportedPassedCourses(existing, ["PACS262422", "PACS262203"]);
  expect(applied.addedCount).toBe(1);
  expect(applied.skippedCount).toBe(1);
  expect(applied.draft.history).toEqual([
    { courseId: "PACS262422", status: "in_progress" },
    { courseId: "PACS262203", status: "passed" },
  ]);
});

test("print validation requires academic year, semester, and at least one planned course", () => {
  expect(validatePrintReadiness(emptyDraft())).toEqual({
    ready: false,
    issues: ["missing_academic_year", "missing_semester", "missing_courses"],
  });
  expect(
    validatePrintReadiness({
      ...emptyDraft(),
      academicYear: "2026/2027",
      semester: "Gasal",
      plannedCourseIds: [],
    }),
  ).toEqual({
    ready: false,
    issues: ["missing_courses"],
  });
  // Active prerequisite or SKS limit warnings do not block printing.
  expect(
    validatePrintReadiness({
      ...emptyDraft(),
      academicYear: "2026/2027",
      semester: "Gasal",
      sksLimit: "1",
      plannedCourseIds: ["PACS262203"],
    }),
  ).toEqual({ ready: true, issues: [] });
});
