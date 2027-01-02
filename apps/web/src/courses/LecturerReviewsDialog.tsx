import type { CourseId } from "@g13/domain/courses";
import { RiArrowRightUpLine } from "@remixicon/react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { courseLecturerReviewsQueryOptions } from "@/curriculum/queries";
import type { CourseLecturer } from "@/curriculum/queries";
import { Button } from "@/ui/button";
import { EmptyState } from "@/ui/empty-state";
import { Loading } from "@/ui/loading";
import { Modal } from "@/ui/modal";
import { RatingStars } from "@/ui/rating-stars";
import { Typography } from "@/ui/typography";
import { useLocale } from "@/useLocale";
import { formatLecturerRatingSummary } from "./course-utils";
import { ReviewCard } from "./ReviewCard";

function LecturerReviewsDialogBody({
  lecturer,
  courseId,
}: {
  lecturer: CourseLecturer;
  courseId: CourseId | null;
}) {
  const { text } = useLocale();
  const query = useInfiniteQuery(courseLecturerReviewsQueryOptions(lecturer.id, courseId));
  const reviews = query.data?.pages.flatMap((page) => page.reviews) ?? [];

  if (query.isPending) {
    return (
      <div className="flex min-h-40 items-center justify-center">
        <Loading />
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="flex min-h-40 flex-col items-center justify-center gap-3 text-center">
        <Typography as="p" variant="paragraph" color="muted" role="alert" className="m-0">
          {text("Could not load reviews.")}
        </Typography>
        <Button.Root
          variant="neutral"
          mode="stroke"
          size="small"
          onClick={() => void query.refetch()}
        >
          {text("Retry loading reviews")}
        </Button.Root>
      </div>
    );
  }

  if (reviews.length === 0) {
    return (
      <EmptyState.Root align="center" className="py-8">
        <EmptyState.Title>
          {courseId !== null ? text("No reviews for this course") : text("No reviews yet")}
        </EmptyState.Title>
      </EmptyState.Root>
    );
  }

  return (
    <>
      <div className="divide-y divide-stroke-soft-200">
        {reviews.map((review) => (
          <ReviewCard key={review.id} review={review} className="py-3.5 first:pt-0 last:pb-0" />
        ))}
      </div>
      {query.hasNextPage && (
        <div className="mt-4 flex justify-center border-t border-stroke-soft-200 pt-4">
          <Button.Root
            variant="neutral"
            mode="stroke"
            size="small"
            isLoading={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            {text("Load more reviews")}
          </Button.Root>
        </div>
      )}
    </>
  );
}

function LecturerReviewsDialogInner({
  lecturer,
  courseId,
  courseTitle,
}: {
  lecturer: CourseLecturer;
  courseId: CourseId | null;
  courseTitle: string;
}) {
  const { text } = useLocale();
  // The body says when there are none, so the header can count zero like any other number.
  const { average, ratingLabel, reviewCountLabel } = formatLecturerRatingSummary(lecturer, text);

  return (
    <>
      <Modal.Header>
        <Modal.Title asChild>
          <Typography as="h2" variant="subtitle1" color="strong" className="m-0 break-words">
            {lecturer.name}{" "}
            <span className="font-normal text-text-sub-600">{text("teaching")}</span> {courseTitle}
          </Typography>
        </Modal.Title>
        <Modal.Description asChild>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {average !== null && (
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <RatingStars size="sm" value={average} label={ratingLabel} />
                <Typography as="span" variant="labelSmall" color="strong" aria-hidden="true">
                  {average.toFixed(1)}
                </Typography>
              </span>
            )}
            <Typography as="span" variant="caption" color="muted">
              {reviewCountLabel}
            </Typography>
          </div>
        </Modal.Description>
      </Modal.Header>
      <Modal.Body className="min-h-60">
        <LecturerReviewsDialogBody lecturer={lecturer} courseId={courseId} />
      </Modal.Body>
      <Modal.Footer>
        <Modal.Close asChild>
          <Button.Root variant="neutral" mode="stroke" size="small">
            {text("Close")}
          </Button.Root>
        </Modal.Close>
        <Button.Root asChild variant="neutral" mode="filled" size="small">
          <Link
            to="/lecturers/$lecturerId"
            params={{ lecturerId: lecturer.id }}
            search={{ course: courseId ?? undefined }}
          >
            <span>{text("View lecturer page")}</span>
            <RiArrowRightUpLine className="size-4" aria-hidden="true" />
          </Link>
        </Button.Root>
      </Modal.Footer>
    </>
  );
}

export function LecturerReviewsDialog({
  lecturer,
  courseId,
  courseTitle,
  onClose,
}: {
  lecturer: CourseLecturer | null;
  courseId: CourseId | null;
  courseTitle: string;
  onClose: () => void;
}) {
  return (
    <Modal.Root open={lecturer !== null} onOpenChange={(open) => !open && onClose()}>
      <Modal.Content className="max-w-3xl">
        {lecturer && (
          <LecturerReviewsDialogInner
            key={`${lecturer.id}-${courseId ?? "all"}`}
            lecturer={lecturer}
            courseId={courseId}
            courseTitle={courseTitle}
          />
        )}
      </Modal.Content>
    </Modal.Root>
  );
}
