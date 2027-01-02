import { infiniteQueryOptions, queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import type { CourseId } from "@g13/domain/courses";
import type {
  CurriculumCourse,
  CurriculumCourseId,
  CurriculumEdition,
  CurriculumId,
} from "@g13/domain/curricula";
import type { LecturerId } from "@g13/domain/lecturers";
import { isCore } from "@/courses/course-utils";
import {
  loadCourseDetails,
  loadCurriculumCatalog,
  loadSyllabusTopics,
} from "@/server/curricula/handler";
import { loadLecturerReviewsPage } from "@/server/reviews/handler";
import type { LecturerReviewCursor, ReviewOrder } from "@/server/reviews/schemas";

const STALE_TIME_MS = 5 * 60 * 1000;
const defaultReviewOrder: ReviewOrder = "newest";

/** Wire/dehydrated shape without `core` and `electives`, which are subsets of `all`. */
export type CompactCurriculumEdition = Omit<CurriculumEdition, "curriculum"> & {
  curriculum: Omit<CurriculumEdition["curriculum"], "core" | "electives">;
};

const expandedEditions = new WeakMap<
  readonly CompactCurriculumEdition[],
  readonly CurriculumEdition[]
>();

function compactCatalog(catalog: readonly CurriculumEdition[]): CompactCurriculumEdition[] {
  return catalog.map(
    ({ curriculum: { core: _core, electives: _electives, ...curriculum }, ...rest }) => ({
      ...rest,
      curriculum,
    }),
  );
}

export function expandCatalog(
  catalog: readonly CompactCurriculumEdition[],
): readonly CurriculumEdition[] {
  const cached = expandedEditions.get(catalog);
  if (cached) return cached;
  const expanded = catalog.map((edition) => {
    const core: CurriculumCourse[] = [];
    const electives: CurriculumCourse[] = [];
    for (const course of edition.curriculum.all) {
      (isCore(course) ? core : electives).push(course);
    }
    return {
      ...edition,
      curriculum: { ...edition.curriculum, core, electives },
    };
  });
  expandedEditions.set(catalog, expanded);
  return expanded;
}

/** Every edition, oldest first, stored without duplicate `core`/`electives` arrays to halve SSR HTML. */
export const curriculumCatalogQuery = () =>
  queryOptions({
    queryKey: ["curricula"],
    queryFn: async () => compactCatalog(await loadCurriculumCatalog()),
    staleTime: STALE_TIME_MS,
  });

/** The catalog a route loader has already fetched. */
export function useCurriculumCatalog(): readonly CurriculumEdition[] {
  return useSuspenseQuery({
    ...curriculumCatalogQuery(),
    select: expandCatalog,
  }).data;
}

/**
 * Metadata-only edition list (no courses or relations) for the roadmap quiz's
 * first paint, cutting ~235 KB out of `/roadmap`'s SSR HTML.
 */
export const curriculumQuizCatalogQuery = () =>
  queryOptions({
    queryKey: ["curricula", "quiz"],
    queryFn: async (): Promise<readonly CurriculumEdition[]> => {
      const catalog = await loadCurriculumCatalog();
      return catalog.map((edition) => ({
        rules: edition.rules,
        relations: [],
        curriculum: {
          ...edition.curriculum,
          all: [],
          core: [],
          electives: [],
        },
      }));
    },
    staleTime: STALE_TIME_MS,
  });

export function useCurriculumQuizCatalog(): readonly CurriculumEdition[] {
  return useSuspenseQuery(curriculumQuizCatalogQuery()).data;
}

export const syllabusTopicsQuery = () =>
  queryOptions({
    queryKey: ["curricula", "topics"],
    queryFn: () => loadSyllabusTopics(),
    staleTime: STALE_TIME_MS,
  });

type CourseDetailsData = Awaited<ReturnType<typeof loadCourseDetails>>;
export type CourseLecturer = CourseDetailsData["lecturers"][number];

export const courseDetailsQuery = (
  curriculumId: CurriculumId,
  curriculumCourseId: CurriculumCourseId,
) =>
  queryOptions({
    queryKey: ["curricula", curriculumId, "details", curriculumCourseId],
    queryFn: () => loadCourseDetails({ data: { curriculumId, curriculumCourseId } }),
    staleTime: STALE_TIME_MS,
  });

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
    staleTime: STALE_TIME_MS,
    refetchOnWindowFocus: false,
  });
