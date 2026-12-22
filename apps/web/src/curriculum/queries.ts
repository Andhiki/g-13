import { infiniteQueryOptions, queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import type { CourseId } from "@g13/domain/courses";
import type { CurriculumCourseId, CurriculumEdition, CurriculumId } from "@g13/domain/curricula";
import type { LecturerId } from "@g13/domain/lecturers";
import {
  loadCourseDetails,
  loadCourseSyllabus,
  loadCurriculumCatalog,
} from "@/server/curricula/handler";
import { loadLecturerReviewsPage } from "@/server/reviews/handler";
import { defaultReviewOrder } from "@/server/reviews/schemas";
import type { LecturerReviewCursor } from "@/server/reviews/schemas";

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

export type CourseLecturerReview = Awaited<
  ReturnType<typeof loadLecturerReviewsPage>
>["reviews"][number];

const initialReviewCursor: LecturerReviewCursor | null = null;

export const courseLecturerReviewsQuery = (lecturerId: LecturerId, courseId: CourseId | null) =>
  infiniteQueryOptions({
    queryKey: ["lecturer-reviews", "published", lecturerId, courseId, defaultReviewOrder],
    queryFn: ({ pageParam }: { pageParam: LecturerReviewCursor | null }) =>
      loadLecturerReviewsPage({
        data: { lecturerId, courseId, order: defaultReviewOrder, cursor: pageParam },
      }),
    initialPageParam: initialReviewCursor,
    getNextPageParam: (page) => page.nextCursor,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
