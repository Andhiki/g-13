import type { CurriculumCourse, CurriculumEdition } from "@g13/domain/curricula";
import { planningInput } from "@/routes/_public/roadmap/-shared/planning-input";
import { finishedIds } from "@/routes/_public/roadmap/-shared/progress";
import { getRoadmap } from "@/routes/_public/roadmap/-shared/roadmap-cache";
import { validateRoadmapSearch } from "@/routes/_public/roadmap/-shared/search";
import { courseByIdMap, isPlaceholderSlot } from "./courses";

export const historyStatuses = ["passed", "in_progress", "not_passed"] as const;
export type HistoryStatus = (typeof historyStatuses)[number];

export type HistoryEntry = {
  courseId: string;
  status: HistoryStatus;
};

export type PraKrsDraft = {
  version: 1;
  academicYear: string;
  semester: string;
  sksLimit: string;
  history: HistoryEntry[];
  plannedCourseIds: string[];
};

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export const ACTIVE_EDITION_STORAGE_KEY = "cs-courses:pra-krs:active-edition";
export const ROADMAP_STORAGE_KEY = "cs-courses:roadmap";

export function draftStorageKey(editionId: string): string {
  return `cs-courses:pra-krs:draft:${editionId}`;
}

export function emptyDraft(): PraKrsDraft {
  return {
    version: 1,
    academicYear: "",
    semester: "",
    sksLimit: "",
    history: [],
    plannedCourseIds: [],
  };
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function isHistoryStatus(value: unknown): value is HistoryStatus {
  return historyStatuses.some((status) => status === value);
}

function readStringField(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/**
 * Validates and migrates a raw stored draft to version 1.
 * Drops unknown properties (including any sensitive fields), rejects invalid statuses,
 * and deduplicates both lists while preserving order.
 */
export function sanitizeDraft(raw: unknown): PraKrsDraft | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = Object.fromEntries(Object.entries(raw));
  if (record.version !== undefined && record.version !== 1) return null;

  const history: HistoryEntry[] = [];
  const seenHistory = new Set<string>();
  const rawHistory: unknown[] = Array.isArray(record.history) ? record.history : [];
  for (const item of rawHistory) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const entry = Object.fromEntries(Object.entries(item));
    const courseId = typeof entry.courseId === "string" ? entry.courseId.trim() : "";
    if (!courseId || seenHistory.has(courseId) || !isHistoryStatus(entry.status)) continue;
    seenHistory.add(courseId);
    history.push({ courseId, status: entry.status });
  }

  const plannedCourseIds: string[] = [];
  const seenPlanned = new Set<string>();
  const rawPlanned: unknown[] = Array.isArray(record.plannedCourseIds)
    ? record.plannedCourseIds
    : [];
  for (const item of rawPlanned) {
    if (typeof item !== "string") continue;
    const courseId = item.trim();
    if (!courseId || seenPlanned.has(courseId)) continue;
    seenPlanned.add(courseId);
    plannedCourseIds.push(courseId);
  }

  return {
    version: 1,
    academicYear: readStringField(record.academicYear),
    semester: readStringField(record.semester),
    sksLimit: readStringField(record.sksLimit),
    history,
    plannedCourseIds,
  };
}

export type ReadDraftResult = {
  draft: PraKrsDraft;
  storageUnavailable: boolean;
  recoveredCorrupt: boolean;
};

export function readDraft(
  editionId: string,
  storage: StorageLike | null = defaultStorage(),
  options: { removeCorrupt?: boolean } = {},
): ReadDraftResult {
  const removeCorrupt = options.removeCorrupt ?? true;
  if (!storage) {
    return { draft: emptyDraft(), storageUnavailable: true, recoveredCorrupt: false };
  }
  const key = draftStorageKey(editionId);
  let rawText: string | null;
  try {
    rawText = storage.getItem(key);
  } catch {
    return { draft: emptyDraft(), storageUnavailable: true, recoveredCorrupt: false };
  }
  if (rawText === null) {
    return { draft: emptyDraft(), storageUnavailable: false, recoveredCorrupt: false };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    if (removeCorrupt) {
      try {
        storage.removeItem(key);
      } catch {
        return { draft: emptyDraft(), storageUnavailable: true, recoveredCorrupt: true };
      }
    }
    return { draft: emptyDraft(), storageUnavailable: false, recoveredCorrupt: true };
  }
  const draft = sanitizeDraft(parsed);
  if (!draft) {
    if (removeCorrupt) {
      try {
        storage.removeItem(key);
      } catch {
        return { draft: emptyDraft(), storageUnavailable: true, recoveredCorrupt: true };
      }
    }
    return { draft: emptyDraft(), storageUnavailable: false, recoveredCorrupt: true };
  }
  return { draft, storageUnavailable: false, recoveredCorrupt: false };
}

export function writeDraft(
  editionId: string,
  draft: PraKrsDraft,
  storage: StorageLike | null = defaultStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(draftStorageKey(editionId), JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function clearDraft(
  editionId: string,
  storage: StorageLike | null = defaultStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.removeItem(draftStorageKey(editionId));
    return true;
  } catch {
    return false;
  }
}

export function readActiveEditionId(storage: StorageLike | null = defaultStorage()): string | null {
  if (!storage) return null;
  try {
    const value = storage.getItem(ACTIVE_EDITION_STORAGE_KEY);
    return value && value.trim() ? value : null;
  } catch {
    return null;
  }
}

export function writeActiveEditionId(
  editionId: string,
  storage: StorageLike | null = defaultStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(ACTIVE_EDITION_STORAGE_KEY, editionId);
    return true;
  } catch {
    return false;
  }
}

export function addHistoryEntry(
  draft: PraKrsDraft,
  courseId: string,
  status: HistoryStatus,
): { draft: PraKrsDraft; added: boolean } {
  if (draft.history.some((entry) => entry.courseId === courseId)) {
    return { draft, added: false };
  }
  return {
    draft: { ...draft, history: [...draft.history, { courseId, status }] },
    added: true,
  };
}

export function updateHistoryStatus(
  draft: PraKrsDraft,
  courseId: string,
  status: HistoryStatus,
): PraKrsDraft {
  return {
    ...draft,
    history: draft.history.map((entry) =>
      entry.courseId === courseId ? { ...entry, status } : entry,
    ),
  };
}

export function removeHistoryEntry(draft: PraKrsDraft, courseId: string): PraKrsDraft {
  return {
    ...draft,
    history: draft.history.filter((entry) => entry.courseId !== courseId),
  };
}

export function addPlannedCourse(
  draft: PraKrsDraft,
  courseId: string,
): { draft: PraKrsDraft; added: boolean } {
  if (draft.plannedCourseIds.includes(courseId)) {
    return { draft, added: false };
  }
  return {
    draft: { ...draft, plannedCourseIds: [...draft.plannedCourseIds, courseId] },
    added: true,
  };
}

export function removePlannedCourse(draft: PraKrsDraft, courseId: string): PraKrsDraft {
  return {
    ...draft,
    plannedCourseIds: draft.plannedCourseIds.filter((id) => id !== courseId),
  };
}

export function missingCatalogCourseIds(
  draft: PraKrsDraft,
  courseById: ReadonlyMap<string, CurriculumCourse>,
): string[] {
  const missing = new Set<string>();
  for (const entry of draft.history) {
    if (!courseById.has(entry.courseId)) missing.add(entry.courseId);
  }
  for (const courseId of draft.plannedCourseIds) {
    if (!courseById.has(courseId)) missing.add(courseId);
  }
  return [...missing];
}

export type RoadmapImportResult =
  | { status: "ok"; courseIds: string[] }
  | { status: "no_saved" }
  | { status: "wrong_edition" }
  | { status: "no_passed" }
  | { status: "storage_unavailable" };

/**
 * Optionally reads passed course IDs from Roadmap's existing `localStorage` draft for the active
 * edition, without coupling the two drafts' schemas.
 */
export function readPassedCoursesFromRoadmap(
  edition: CurriculumEdition,
  catalog: readonly CurriculumEdition[],
  storage: StorageLike | null = defaultStorage(),
): RoadmapImportResult {
  if (!storage) return { status: "storage_unavailable" };
  let rawText: string | null;
  try {
    rawText = storage.getItem(ROADMAP_STORAGE_KEY);
  } catch {
    return { status: "storage_unavailable" };
  }
  if (!rawText) return { status: "no_saved" };

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { status: "no_saved" };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { status: "no_saved" };
  }
  const saved = validateRoadmapSearch(Object.fromEntries(Object.entries(parsed)));
  if (!saved.kurikulum) return { status: "no_saved" };
  if (saved.kurikulum !== edition.curriculum.id) return { status: "wrong_edition" };

  const input = planningInput(saved, catalog);
  const candidateIds = new Set<string>();
  if (input?.progress) {
    const fromStart = getRoadmap({ ...input, progress: null });
    for (const id of finishedIds(fromStart, input.progress)) candidateIds.add(id);
  } else if (saved.selesai) {
    for (const [id, done] of Object.entries(saved.selesai)) {
      if (done) candidateIds.add(id);
    }
  }

  const courseById = courseByIdMap(edition);
  const courseIds = [...candidateIds].filter((id) => {
    const course = courseById.get(id);
    return course !== undefined && !isPlaceholderSlot(course);
  });
  return courseIds.length > 0 ? { status: "ok", courseIds } : { status: "no_passed" };
}

/**
 * Adds imported passed course IDs to history without creating duplicates or overwriting
 * statuses the student already recorded in Pra-KRS.
 */
export function applyImportedPassedCourses(
  draft: PraKrsDraft,
  courseIds: readonly string[],
): { draft: PraKrsDraft; addedCount: number; skippedCount: number } {
  const existing = new Set(draft.history.map((entry) => entry.courseId));
  const additions: HistoryEntry[] = [];
  let skippedCount = 0;

  for (const courseId of courseIds) {
    if (existing.has(courseId)) {
      skippedCount++;
      continue;
    }
    existing.add(courseId);
    additions.push({ courseId, status: "passed" });
  }

  return {
    draft: additions.length > 0 ? { ...draft, history: [...draft.history, ...additions] } : draft,
    addedCount: additions.length,
    skippedCount,
  };
}
