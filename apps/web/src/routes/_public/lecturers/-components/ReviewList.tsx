import type { ReactNode } from "react";
import { RiThumbUpFill, RiThumbUpLine } from "@remixicon/react";
import { useLocale } from "@/useLocale";
import { ReviewCard } from "@/courses/ReviewCard";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { CourseChip } from "@/ui/course-chip";
import { Skeleton } from "@/ui/skeleton";
import type { loadLecturerReviewsPage } from "@/server/reviews/handler";
import { courseDisplayName } from "@/server/reviews/course-search";

type Review = Awaited<ReturnType<typeof loadLecturerReviewsPage>>["reviews"][number];
type ReviewCardData = Omit<Review, "overall" | "likeCount">;

/** Stands in for review cards while a page of reviews loads; `isContinued` sits under an existing list. */
export function ReviewListSkeleton({
  count,
  isContinued = false,
}: {
  count: number;
  isContinued?: boolean;
}) {
  const { text } = useLocale("lecturers");
  return (
    <div
      role="status"
      aria-label={text("Loading reviews…")}
      className={`divide-y divide-stroke-soft-200 border-b border-stroke-soft-200 ${isContinued ? "" : "border-t"}`}
    >
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="py-3 sm:py-4">
          <div className="space-y-1.5 py-[3px]">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/5" />
          </div>
          <Skeleton className="mt-2 h-6 w-40 rounded-md" />
          <div className="mt-2 flex gap-4">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-32" />
          </div>
          <div className="mt-2 flex items-center justify-between gap-3">
            <Skeleton className="h-4 w-64 max-w-[70%]" />
            <Skeleton className="h-8 w-12 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ReviewList({
  reviews,
  pendingReviews,
  language,
  emptyState,
  likedReviews,
  pendingLikes,
  canLike,
  onLike,
}: {
  reviews: Review[];
  pendingReviews: ReviewCardData[];
  language: "id" | "en";
  emptyState: ReactNode;
  likedReviews: string[];
  pendingLikes: Readonly<Record<string, boolean>>;
  canLike: boolean;
  onLike: (reviewId: string, liked: boolean) => void;
}) {
  const { text } = useLocale("lecturers");
  if (!pendingReviews.length && !reviews.length) return emptyState;
  const likedIds = new Set(likedReviews);
  return (
    <div className="divide-y divide-stroke-soft-200 border-y border-stroke-soft-200">
      {pendingReviews.map((review) => (
        <ReviewCard
          key={review.id}
          id={`review-${review.id}`}
          review={review}
          namespace="lecturers"
          language={language}
          date={review.createdAt}
          pending
          course={<CourseChip code={review.code} name={courseDisplayName(review, language)} />}
          action={
            <Badge.Root variant="warning" size="medium">
              {text("Pending moderator review")}
            </Badge.Root>
          }
        />
      ))}
      {reviews.map((review) => {
        const savedLike = likedIds.has(review.id);
        const liked = pendingLikes[review.id] ?? savedLike;
        const count = review.likeCount + Number(liked) - Number(savedLike);
        const Icon = liked ? RiThumbUpFill : RiThumbUpLine;
        return (
          <ReviewCard
            key={review.id}
            id={`review-${review.id}`}
            review={review}
            namespace="lecturers"
            language={language}
            date={review.createdAt}
            course={<CourseChip code={review.code} name={courseDisplayName(review, language)} />}
            action={
              <Button.Root
                size="xsmall"
                variant="neutral"
                mode="stroke"
                compact
                className={
                  // oxlint-disable-next-line shadcn/no-restyle -- the like count uses tabular numerals so digits do not shift as the count changes
                  "min-w-9 shrink-0 tabular-nums"
                }
                aria-pressed={liked}
                aria-label={text(liked ? "Unlike review" : "Like review")}
                disabled={!canLike}
                onClick={() => onLike(review.id, !liked)}
              >
                <Icon className="size-4" aria-hidden="true" />
                {count}
              </Button.Root>
            }
          />
        );
      })}
    </div>
  );
}
