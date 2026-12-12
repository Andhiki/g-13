import type { ReactNode } from "react";
import { RiStarFill, RiThumbUpFill, RiThumbUpLine } from "@remixicon/react";
import { useLocale } from "@/useLocale";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { CourseChip } from "@/ui/course-chip";
import { Skeleton } from "@/ui/skeleton";
import { Typography } from "@/ui/typography";
import { formatDate } from "@/date-format";
import type { loadLecturerReviewsPage } from "@/server/reviews/handler";
import { courseDisplayName } from "@/server/reviews/course-search";

type Review = Awaited<ReturnType<typeof loadLecturerReviewsPage>>["reviews"][number];

type ReviewCardData = Omit<Review, "overall" | "likeCount">;

function ReviewAspectRatings({ review, pending }: { review: ReviewCardData; pending: boolean }) {
  const { text } = useLocale("lecturers");
  const scores: [string, number][] = [
    ["Clarity", review.clarity],
    ["Support", review.support],
    ["Organization", review.organization],
  ];
  return (
    <dl className="mb-0 mt-2 flex flex-wrap gap-x-4 gap-y-1">
      {scores.map(([label, value]) => (
        <div key={label} className="flex items-center gap-1.5">
          <Typography as="dt" variant="caption" color="muted">
            {text(label)}
          </Typography>
          <dd
            className={`m-0 flex items-center gap-0.5 text-label-xs tabular-nums ${pending ? "text-text-sub-600" : ""}`}
          >
            {value}
            <RiStarFill
              aria-hidden="true"
              className={`size-3.5 ${pending ? "text-text-soft-400" : "text-primary-base"}`}
            />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function ReviewCard({
  review,
  language,
  action,
  pending = false,
}: {
  review: ReviewCardData;
  language: "id" | "en";
  action: ReactNode;
  pending?: boolean;
}) {
  const { text } = useLocale("lecturers");
  return (
    <article key={review.id} id={`review-${review.id}`} className="min-w-0 py-3 sm:py-4">
      <Typography
        as="p"
        color={pending ? "muted" : "inherit"}
        className={
          // oxlint-disable-next-line shadcn/no-restyle -- public review body reads best relaxed; the paragraph label scale runs tighter than prose wants
          "m-0 whitespace-pre-wrap break-words leading-relaxed"
        }
      >
        {review.body}
      </Typography>
      <div className="mt-2">
        <CourseChip code={review.code} name={courseDisplayName(review, language)} />
      </div>
      <ReviewAspectRatings review={review} pending={pending} />
      <footer className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1 max-[359px]:basis-full">
          <Typography
            as="span"
            variant="labelSmall"
            color={pending ? "muted" : "inherit"}
            className="min-w-0 wrap-anywhere"
          >
            {review.authorName.toLowerCase() === "anonymous"
              ? text("Anonymous")
              : review.authorName}
          </Typography>
          <Typography
            as="time"
            variant="caption"
            color="muted"
            dateTime={review.createdAt.toISOString()}
          >
            {formatDate(review.createdAt.getTime(), language)}
          </Typography>
          <span className="inline-flex min-w-0 items-baseline gap-x-1.5">
            <Typography as="span" variant="caption" color="muted" aria-hidden="true">
              ·
            </Typography>
            <Typography as="span" variant="caption" color="muted" className="min-w-0">
              {review.termLabel}
            </Typography>
          </span>
        </div>
        <div className="flex shrink-0 items-center max-[359px]:ml-auto">{action}</div>
      </footer>
    </article>
  );
}

/** Stands in for review cards while a page of reviews loads; `continued` sits under an existing list. */
export function ReviewListSkeleton({
  count,
  continued = false,
}: {
  count: number;
  continued?: boolean;
}) {
  const { text } = useLocale("lecturers");
  return (
    <div
      role="status"
      aria-label={text("Loading reviews…")}
      className={`divide-y divide-stroke-soft-200 border-b border-stroke-soft-200 ${continued ? "" : "border-t"}`}
    >
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="py-3 sm:py-4">
          <div className="space-y-2 py-0.5">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/5" />
          </div>
          <Skeleton className="mt-3 h-6 w-56 rounded-md" />
          <div className="mt-3 flex gap-4">
            <Skeleton className="h-3.5 w-16" />
            <Skeleton className="h-3.5 w-16" />
            <Skeleton className="h-3.5 w-20" />
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="h-8 w-14 rounded-lg" />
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
  if (!pendingReviews.length && !reviews.length) {
    return emptyState;
  }
  const likedIds = new Set(likedReviews);
  return (
    <div className="divide-y divide-stroke-soft-200 border-y border-stroke-soft-200">
      {pendingReviews.map((review) => (
        <ReviewCard
          key={review.id}
          review={review}
          language={language}
          pending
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
        return (
          <ReviewCard
            key={review.id}
            review={review}
            language={language}
            action={
              <ReviewLikeButton
                reviewId={review.id}
                count={count}
                liked={liked}
                canLike={canLike}
                onLike={onLike}
              />
            }
          />
        );
      })}
    </div>
  );
}

function ReviewLikeButton({
  reviewId,
  count,
  liked,
  canLike,
  onLike,
}: {
  reviewId: string;
  count: number;
  liked: boolean;
  canLike: boolean;
  onLike: (reviewId: string, liked: boolean) => void;
}) {
  const { text } = useLocale("lecturers");
  const Icon = liked ? RiThumbUpFill : RiThumbUpLine;
  return (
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
      onClick={() => onLike(reviewId, !liked)}
    >
      <Icon className="size-4" aria-hidden="true" />
      {count}
    </Button.Root>
  );
}
