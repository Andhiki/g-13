import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  getCurriculum,
  getUnlockStatus,
  parsePassedCourses,
  passedCredits,
  type CurriculumId,
} from "@g13/curriculum";

const storageKey = (curriculum: CurriculumId) => `cs-courses:progress:${curriculum}`;
const listeners = new Set<() => void>();

function read(curriculum: CurriculumId): string | null {
  try {
    return localStorage.getItem(storageKey(curriculum));
  } catch {
    return null;
  }
}

// Used only when storage throws (private mode, blocked site data), so marking
// still works until the page closes.
const memory = new Map<CurriculumId, string>();

function write(curriculum: CurriculumId, passed: ReadonlySet<string>) {
  const value = JSON.stringify([...passed]);
  try {
    if (passed.size) localStorage.setItem(storageKey(curriculum), value);
    else localStorage.removeItem(storageKey(curriculum));
    memory.delete(curriculum);
  } catch {
    memory.set(curriculum, value);
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key?.startsWith("cs-courses:progress:")) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The courses a student marked as passed in one curriculum version, kept in this browser. */
export function useCourseProgress(curriculum: CurriculumId) {
  const raw = useSyncExternalStore(
    subscribe,
    () => memory.get(curriculum) ?? read(curriculum),
    () => null,
  );
  const data = getCurriculum(curriculum);
  const passed = useMemo(() => parsePassedCourses(raw, data), [raw, data]);
  const status = useMemo(() => getUnlockStatus(curriculum, passed), [curriculum, passed]);
  const credits = useMemo(() => passedCredits(data, passed), [data, passed]);

  const setPassed = useCallback(
    (id: string, value: boolean) => {
      const next = new Set(passed);
      if (value) next.add(id);
      else next.delete(id);
      write(curriculum, next);
    },
    [curriculum, passed],
  );

  const setManyPassed = useCallback(
    (ids: readonly string[], value: boolean) => {
      const next = new Set(passed);
      for (const id of ids) {
        if (value) next.add(id);
        else next.delete(id);
      }
      write(curriculum, next);
    },
    [curriculum, passed],
  );

  /** Marks every required course placed in semesters 1 to `semester` as passed. */
  const passThrough = useCallback(
    (semester: number) => {
      const next = new Set(passed);
      for (const course of data.all) {
        const placed = course.placements.some(
          (placement) =>
            placement.section === "core" &&
            placement.semester !== null &&
            placement.semester <= semester,
        );
        if (placed) next.add(course.id);
      }
      write(curriculum, next);
    },
    [curriculum, data, passed],
  );

  const clear = useCallback(() => write(curriculum, new Set()), [curriculum]);

  return { passed, status, credits, setPassed, setManyPassed, passThrough, clear };
}
