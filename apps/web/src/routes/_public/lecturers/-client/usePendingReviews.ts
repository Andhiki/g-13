import type { ReviewId } from "@g13/domain/reviews";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import {
  forgetPendingReviewIds,
  pendingReviewIdsFrom,
  readPendingReviewIds,
  readStoredPendingReviewIds,
  subscribePendingReviewIds,
  writePendingReviewIds,
} from "./pending-review-storage";
import {
  lecturerDetailQueryOptions,
  lecturerReviewsKey,
  ownPendingReviewsQueryOptions,
} from "./queries";

/**
 * Reviews this browser submitted that still wait for moderation. Their IDs live in
 * localStorage; once moderation resolves one, the lecturer's published data is refetched.
 */
export function usePendingReviews(lecturerId: string, publishedIds: ReadonlySet<ReviewId>) {
  const queryClient = useQueryClient();
  const storageKey = `lecturer-pending-reviews:${lecturerId}`;
  const stored = useSyncExternalStore(
    subscribePendingReviewIds,
    () => readStoredPendingReviewIds(storageKey),
    () => null,
  );
  const pendingIds = useMemo(() => pendingReviewIdsFrom(stored), [stored]);
  const pendingQuery = useQuery(ownPendingReviewsQueryOptions(lecturerId, pendingIds));

  useEffect(() => {
    if (!pendingQuery.isFetchedAfterMount || pendingQuery.isFetching || !pendingQuery.isSuccess)
      return;
    const activeIds = new Set(pendingQuery.data.map(({ id }) => id));
    const resolvedIds = new Set(pendingIds.filter((id) => !activeIds.has(id)));
    if (!resolvedIds.size) return;
    void queryClient.invalidateQueries({
      queryKey: lecturerDetailQueryOptions(lecturerId).queryKey,
    });
    void queryClient.invalidateQueries({ queryKey: lecturerReviewsKey(lecturerId) });
    try {
      writePendingReviewIds(
        storageKey,
        readPendingReviewIds(storageKey).filter((id) => !resolvedIds.has(id)),
      );
    } catch {
      forgetPendingReviewIds(storageKey);
    }
  }, [
    lecturerId,
    pendingIds,
    pendingQuery.data,
    pendingQuery.isFetchedAfterMount,
    pendingQuery.isFetching,
    pendingQuery.isSuccess,
    storageKey,
    queryClient,
  ]);

  return {
    pendingReviews: (pendingQuery.data ?? []).filter((review) => !publishedIds.has(review.id)),
    /** Remembers a submitted review; returns false when browser storage is unavailable. */
    trackPendingReview: (reviewId: ReviewId) => {
      try {
        writePendingReviewIds(storageKey, [...readPendingReviewIds(storageKey), reviewId]);
        return true;
      } catch {
        return false;
      }
    },
  };
}
