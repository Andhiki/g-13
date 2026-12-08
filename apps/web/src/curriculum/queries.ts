import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import type { CurriculumCourseId, CurriculumEdition, CurriculumId } from "@g13/domain/curricula";
import {
  loadCourseDetails,
  loadCourseSyllabus,
  loadCurriculumCatalog,
} from "@/server/curricula/handler";

/** Every edition, oldest first. Moderators edit it rarely, so a visit reuses it for minutes. */
export const curriculumCatalogQuery = () =>
  queryOptions({
    queryKey: ["curricula"],
    queryFn: () => loadCurriculumCatalog(),
    staleTime: 5 * 60 * 1000,
  });

/** The catalog a route loader has already fetched. */
export function useCurriculumCatalog(): readonly CurriculumEdition[] {
  return useSuspenseQuery(curriculumCatalogQuery()).data;
}

export const courseSyllabusQuery = (
  curriculumId: CurriculumId,
  curriculumCourseId: CurriculumCourseId,
) =>
  queryOptions({
    queryKey: ["curricula", curriculumId, "syllabus", curriculumCourseId],
    queryFn: () => loadCourseSyllabus({ data: { curriculumId, curriculumCourseId } }),
    staleTime: 5 * 60 * 1000,
  });

export type CourseDetailsData = Awaited<ReturnType<typeof loadCourseDetails>>;
export type CourseLecturer = CourseDetailsData["lecturers"][number];

export const courseDetailsQuery = (
  curriculumId: CurriculumId,
  curriculumCourseId: CurriculumCourseId,
) =>
  queryOptions({
    queryKey: ["curricula", curriculumId, "details", curriculumCourseId],
    queryFn: () => loadCourseDetails({ data: { curriculumId, curriculumCourseId } }),
    staleTime: 5 * 60 * 1000,
  });
