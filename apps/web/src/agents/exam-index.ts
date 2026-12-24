import { examCourses } from "@/routes/_public/exam/-shared/catalog";
import type { ExamCourseEntry } from "@/routes/_public/exam/-shared/contracts";
import type { ExamArchiveIndexEntry } from "./llms";

function sortYears(years: string[]): string[] {
  return [...years].sort(
    (a, b) =>
      Number(a === "Tanpa tahun") - Number(b === "Tanpa tahun") ||
      b.localeCompare(a, "id", { numeric: true }),
  );
}

/**
 * Loads the exam archive catalog and returns a compact course → available years index.
 */
export async function loadExamArchiveIndex(
  catalog: readonly ExamCourseEntry[] = examCourses,
): Promise<ExamArchiveIndexEntry[]> {
  return Promise.all(
    catalog.map(async (entry) => {
      const detail = (await entry.load()).default;
      const years = sortYears(detail.years.map((year) => year.name));
      return { id: entry.id, name: entry.name, years };
    }),
  );
}
