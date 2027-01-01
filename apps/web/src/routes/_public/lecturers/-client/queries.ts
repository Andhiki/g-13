import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import type { Language } from "@g13/i18n";
import {
  loadBrowserLikes,
  loadCoursePickerPage,
  loadLecturerReviewsPage,
  loadOwnPendingReviews,
  loadTurnstileSiteKey,
} from "@/server/reviews/handler";
import { loadLecturerDetail, loadLecturerDirectory } from "@/server/lecturers/handler";
import type {
  CoursePickerCursor,
  LecturerReviewCursor,
  ReviewOrder,
} from "@/server/reviews/schemas";

export const defaultReviewOrder = "newest" satisfies ReviewOrder;
const pendingReviewBatchSize = 90;
const firstPage: CoursePickerCursor | null = null;
const publicQueryDefaults = { staleTime: 5 * 60 * 1000, refetchOnWindowFocus: false } as const;

export function coursePickerQueryOptions(query: string, language: Language) {
  return infiniteQueryOptions({
    queryKey: ["lecturer-reviews", "course-picker", language, query],
    queryFn: ({ pageParam }: { pageParam: CoursePickerCursor | null }) =>
      loadCoursePickerPage({ data: { cursor: pageParam, query, language } }),
    initialPageParam: firstPage,
    getNextPageParam: (page) => page.nextCursor,
    ...publicQueryDefaults,
  });
}

export function turnstileSiteKeyQueryOptions() {
  return queryOptions({
    queryKey: ["turnstile", "site-key"],
    queryFn: () => loadTurnstileSiteKey(),
    ...publicQueryDefaults,
  });
}

export function lecturerDirectoryQueryOptions() {
  return queryOptions({
    queryKey: ["lecturer-reviews", "directory"],
    queryFn: async () => {
      const data = await loadLecturerDirectory();
      if (!data) throw notFound();
      return data;
    },
    ...publicQueryDefaults,
  });
}

export function lecturerDetailQueryOptions(lecturerId: string) {
  return queryOptions({
    queryKey: ["lecturer-reviews", "detail", lecturerId],
    queryFn: async () => {
      const data = await loadLecturerDetail({ data: { lecturerId } });
      if (!data) throw notFound();
      return data;
    },
    ...publicQueryDefaults,
  });
}

export const lecturerReviewsKey = (lecturerId: string) =>
  ["lecturer-reviews", "published", lecturerId] as const;

export function lecturerReviewsQueryOptions(
  lecturerId: string,
  courseId: string | null = null,
  order: ReviewOrder = defaultReviewOrder,
) {
  return infiniteQueryOptions({
    queryKey: [...lecturerReviewsKey(lecturerId), courseId, order],
    queryFn: ({ pageParam }: { pageParam: LecturerReviewCursor | null }) =>
      loadLecturerReviewsPage({ data: { lecturerId, courseId, order, cursor: pageParam } }),
    initialPageParam: null,
    getNextPageParam: (page) => page.nextCursor,
    ...publicQueryDefaults,
  });
}

export function ownPendingReviewsQueryOptions(lecturerId: string, reviewIds: string[]) {
  return queryOptions({
    queryKey: ["lecturer-reviews", "own-pending", lecturerId, reviewIds],
    queryFn: async () => {
      const batches = [];
      for (let start = 0; start < reviewIds.length; start += pendingReviewBatchSize) {
        batches.push(
          loadOwnPendingReviews({
            data: { lecturerId, reviewIds: reviewIds.slice(start, start + pendingReviewBatchSize) },
          }),
        );
      }
      return (await Promise.all(batches))
        .flat()
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    },
    enabled: reviewIds.length > 0,
  });
}

export function lecturerBrowserLikesQueryOptions(browserId: string) {
  return queryOptions({
    queryKey: ["lecturer-reviews", "likes", browserId],
    queryFn: () => loadBrowserLikes({ data: { browserId } }),
    ...publicQueryDefaults,
  });
}
