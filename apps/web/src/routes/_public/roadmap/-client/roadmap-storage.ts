import { validateRoadmapSearch } from "../-shared/search";
import type { RoadmapSearch } from "../-shared/search";

const storageKey = "cs-courses:roadmap";
const listeners = new Set<() => void>();
// Keeps the last write for this tab when storage is unavailable or full.
let unsaved: string | null | undefined;

/** Identifies a plan by its choices, not by the quiz step or view it is open on. */
export function planKey(answers: RoadmapSearch) {
  return JSON.stringify({
    ...answers,
    langkah: undefined,
    hasil: undefined,
    tampilan: undefined,
  });
}

export function readStoredRoadmap(): string | null {
  if (unsaved !== undefined) return unsaved;
  try {
    return localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

export function parseStoredRoadmap(raw: string | null): RoadmapSearch | null {
  try {
    const stored: unknown = JSON.parse(raw ?? "null");
    if (!stored || typeof stored !== "object" || Array.isArray(stored)) return null;
    const saved = validateRoadmapSearch(Object.fromEntries(Object.entries(stored)));
    return saved.kurikulum ? saved : null;
  } catch {
    return null;
  }
}

export function writeStoredRoadmap(answers: RoadmapSearch) {
  const raw = answers.kurikulum ? JSON.stringify(answers) : null;
  unsaved = raw;
  try {
    if (raw === null) localStorage.removeItem(storageKey);
    else localStorage.setItem(storageKey, raw);
    unsaved = undefined;
  } catch {
    // `unsaved` keeps the value for this tab.
  }
  for (const listener of listeners) listener();
}

export function subscribeStoredRoadmap(listener: () => void) {
  const onStorage = () => listener();
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}
