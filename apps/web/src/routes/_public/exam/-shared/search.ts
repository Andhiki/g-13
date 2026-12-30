import { searchQuery } from "@/search";
import type { ArchiveLocation, ExamPaper } from "./contracts";

/** What narrows a list: `q` the root's courses, `exam` a course's papers. */
type ArchiveFilters = { q?: string; exam?: NonNullable<ExamPaper["exam"]> };

/** `year` finds a repeated `file`; alone, as in older links, it scrolls the course to that year. */
export type ArchiveSearch = ArchiveFilters & { course?: string; year?: string; file?: string };

export function validateArchiveSearch(input: Record<string, unknown>): ArchiveSearch {
  const course =
    typeof input.course === "string" && input.course.length > 0 && input.course.length <= 300
      ? input.course
      : undefined;
  const rawYear = typeof input.year === "number" ? String(input.year) : input.year;
  const year =
    course && typeof rawYear === "string" && rawYear.length > 0 && rawYear.length <= 100
      ? rawYear
      : undefined;
  const file =
    year && typeof input.file === "string" && /^[\w-]{1,200}$/.test(input.file)
      ? input.file
      : undefined;
  const exam = course && (input.exam === "UTS" || input.exam === "UAS") ? input.exam : undefined;
  return { course, year, file, exam, q: course ? undefined : searchQuery(input.q) };
}

/** The folder's URL, with the filters that apply to it. */
export function folderSearch(
  location: ArchiveLocation,
  { q, exam }: ArchiveFilters = {},
): ArchiveSearch {
  const [course] = location;
  return course === undefined ? { q } : { course, exam };
}
