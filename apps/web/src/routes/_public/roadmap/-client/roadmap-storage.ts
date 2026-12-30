import { validateRoadmapSearch } from "../-shared/search";
import type { RoadmapSearch } from "../-shared/search";

export function readStoredRoadmap(): string | null {
  try {
    return localStorage.getItem("cs-courses:roadmap");
  } catch {
    // Browsing still works when storage is unavailable.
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
    // Browsing still works when the saved contents are invalid.
    return null;
  }
}
