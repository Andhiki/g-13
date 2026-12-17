import { mutationOptions } from "@tanstack/react-query";
import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import { publishLecturerReview, updateReviewLike } from "@/server/reviews/handler";
import type { loadLecturerReviewsPage } from "@/server/reviews/handler";
import type { ReviewSubmissionInput } from "@/server/reviews/schemas";
import {
  lecturerBrowserLikesQueryOptions,
  lecturerDetailQueryOptions,
  lecturerDirectoryQueryOptions,
  lecturerReviewsKey,
} from "./queries";

type ReviewPages = InfiniteData<Awaited<ReturnType<typeof loadLecturerReviewsPage>>>;

export type SubmittedReview = Awaited<ReturnType<typeof publishLecturerReview>>;

export function publishLecturerReviewMutationOptions(queryClient: QueryClient) {
  return mutationOptions({
    mutationFn: (
      input: ReviewSubmissionInput & { turnstileToken: string; browserId: string | null },
    ) => publishLecturerReview({ data: input }),
    onSuccess: async (result, input) => {
      if (result.status === "pending") return;
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: lecturerDirectoryQueryOptions().queryKey,
          exact: true,
        }),
        queryClient.invalidateQueries({
          queryKey: lecturerDetailQueryOptions(input.lecturerId).queryKey,
          exact: true,
        }),
        queryClient.invalidateQueries({ queryKey: lecturerReviewsKey(input.lecturerId) }),
      ]);
    },
  });
}

export type ReviewLikeResult = Awaited<ReturnType<typeof updateReviewLike>>;

export async function applyReviewLikeResult(
  queryClient: QueryClient,
  input: {
    browserId: string;
    lecturerId: string;
    result: ReviewLikeResult;
  },
) {
  const likesKey = lecturerBrowserLikesQueryOptions(input.browserId).queryKey;
  const reviewsKey = lecturerReviewsKey(input.lecturerId);
  await Promise.all([
    queryClient.cancelQueries({ queryKey: likesKey, exact: true }),
    queryClient.cancelQueries({ queryKey: reviewsKey }),
  ]);
  queryClient.setQueriesData<ReviewPages>(
    { queryKey: reviewsKey },
    (data) =>
      data && {
        ...data,
        pages: data.pages.map((page) => ({
          ...page,
          reviews: page.reviews.map((review) =>
            review.id === input.result.reviewId
              ? { ...review, likeCount: input.result.likeCount }
              : review,
          ),
        })),
      },
  );
  queryClient.setQueryData(likesKey, (data) => {
    const ids = data?.filter((id) => id !== input.result.reviewId) ?? [];
    return input.result.liked ? [...ids, input.result.reviewId] : ids;
  });
}
