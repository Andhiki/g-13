import type { CurriculumCourse } from "@g13/domain/curricula";

const storageKey = "cs-courses:puzzle";

/** The guesses already made in the puzzle of `day`, oldest first. */
export function readGuesses(day: number, courses: readonly CurriculumCourse[]): CurriculumCourse[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    if (!saved || typeof saved !== "object" || !("day" in saved) || !("guesses" in saved)) {
      return [];
    }
    if (saved.day !== day || !Array.isArray(saved.guesses)) return [];
    const ids: unknown[] = saved.guesses;
    return ids.flatMap((id) => courses.find((course) => course.id === id) ?? []);
  } catch {
    // The puzzle still works when storage is unavailable or its contents are invalid.
    return [];
  }
}

export function saveGuesses(day: number, guesses: readonly CurriculumCourse[]) {
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify({ day, guesses: guesses.map((course) => course.id) }),
    );
  } catch {
    // The puzzle still works when storage is unavailable.
  }
}
