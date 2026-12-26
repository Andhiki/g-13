import { examCourses } from "@/routes/_public/exam/-shared/catalog";
import { compareYearNames } from "@/routes/_public/exam/-shared/archive";
import type { ExamArchiveIndexEntry } from "./llms";

/**
 * Loads the exam archive catalog and returns a compact course → available years index.
 */
export async function loadExamArchiveIndex(): Promise<ExamArchiveIndexEntry[]> {
  return Promise.all(
    examCourses.map(async (entry) => {
      const detail = (await entry.load()).default;
      const years = detail.years.map((year) => year.name).sort(compareYearNames);
      return { id: entry.id, name: entry.name, years };
    }),
  );
}
