import type { CourseId } from "@g13/domain/courses";
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { Link, useLocation, useRouter } from "@tanstack/react-router";
import { useId, useState } from "react";
import type { ComponentProps } from "react";
import { RiArrowLeftLine, RiStarFill } from "@remixicon/react";
import { Meter, MeterIndicator, MeterTrack } from "@ui-sdk/react/meter";
import { CourseChip } from "@/ui/course-chip";
import { useLocale } from "@/useLocale";
import { FancyButton } from "@/ui/fancy-button";
import { EmptyState } from "@/ui/empty-state";
import { Button } from "@/ui/button";
import { Select } from "@/ui/select";
import { Modal } from "@/ui/modal";
import { Typography } from "@/ui/typography";
import { toast, SuccessToast } from "@/ui/toast";
import { ReviewSubmissionDialog } from "./ReviewSubmissionDialog";
import { RatingGuidePopover } from "./RatingGuidePopover";
import { ReviewFeedPagination } from "./ReviewFeedPagination";
import { ReviewList } from "./ReviewList";
import { ReviewSortMenu } from "./ReviewSortMenu";
import { RatingStars } from "./LecturerReviewCard";
import { courseDisplayName } from "@/server/reviews/course-search";
import { updateReviewLike } from "@/server/reviews/handler";
import { defaultReviewOrder } from "@/server/reviews/schemas";
import type { ReviewOrder } from "@/server/reviews/schemas";
import {
  lecturerBrowserLikesQueryOptions,
  lecturerDetailQueryOptions,
  lecturerReviewsQueryOptions,
} from "../-client/queries";
import { useBrowserId } from "../-client/useBrowserId";
import { usePendingReviews } from "../-client/usePendingReviews";
import { applyReviewLikeResult } from "../-client/mutations";
import { createReviewLikeQueue } from "../-client/review-like-queue";
import { likeErrorMessage } from "../-client/submission-error-message";
import { validateLecturerSearch } from "../-shared/search";

type LecturerDetail = ReturnType<
  typeof useSuspenseQuery<
    Awaited<ReturnType<NonNullable<ReturnType<typeof lecturerDetailQueryOptions>["queryFn"]>>>
  >
>["data"];

function LecturerDetailHeader({
  lecturer,
  onWriteReview,
}: {
  lecturer: LecturerDetail["lecturer"];
  onWriteReview: () => void;
}) {
  const { text } = useLocale("lecturers");
  const overall = lecturer.overallAverage;
  return (
    <header className="mt-3 sm:mt-4">
      <div className="relative flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex min-w-0 flex-1 basis-48 items-center gap-2">
          <Typography as="h1" variant="subtitle1" className="m-0 min-w-0">
            {lecturer.name}
          </Typography>
          <RatingGuidePopover />
        </div>
        <div className="flex items-center gap-1.5">
          <RatingStars
            value={overall}
            label={text("Overall rating: {{rating}}", {
              rating: overall === null ? text("Not rated") : `${overall.toFixed(1)}/5`,
            })}
          />
          {overall !== null && (
            <Typography as="span" variant="label" className="tabular-nums" aria-hidden="true">
              {overall.toFixed(1)}
            </Typography>
          )}
          <Typography as="span" variant="caption" color="muted">
            {`(${text(lecturer.reviewCount === 1 ? "{{count}} review" : "{{count}} reviews", {
              count: lecturer.reviewCount,
            })})`}
          </Typography>
        </div>
        <FancyButton.Root compact className="h-9" onClick={onWriteReview}>
          <Typography as="span" variant="paragraph">
            {text("Write a review")}
          </Typography>
        </FancyButton.Root>
      </div>
    </header>
  );
}

/**
 * The courses students reviewed this lecturer for. Until there is a review, the courses
 * moderators list as taught stand in, so a new lecturer's page still says what they teach.
 */
function LecturerCoursesSection({ lecturer }: { lecturer: LecturerDetail["lecturer"] }) {
  const { text, language } = useLocale("lecturers");
  const taught = lecturer.courses.length === 0 && lecturer.taughtCourses.length > 0;
  const courses = taught ? lecturer.taughtCourses : lecturer.courses;
  const title = text(taught ? "Courses taught" : "Courses reviewed");
  return (
    <section aria-label={title} className="mt-4 sm:mt-6">
      <Typography as="h2" variant="subtitle2" className="mb-0">
        {title}
      </Typography>
      {courses.length ? (
        <ul className="mb-0 mt-2 flex flex-wrap gap-1.5 pl-0">
          {courses.map((course) => (
            <li key={course.id} className="min-w-0 max-w-full">
              <CourseChip code={course.code} name={courseDisplayName(course, language)} />
            </li>
          ))}
        </ul>
      ) : (
        <Typography as="p" variant="paragraph" color="muted" className="mb-0 mt-2">
          {text("No reviews yet. Be the first to share your experience.")}
        </Typography>
      )}
    </section>
  );
}

function AverageRatingRow({ label, value }: { label: string; value: number | null }) {
  const { text } = useLocale("lecturers");
  return (
    <div className="col-span-3 grid grid-cols-subgrid items-center">
      <Typography as="dt" variant="label" color="muted">
        {text(label)}
      </Typography>
      <dd className="col-span-2 m-0 grid grid-cols-subgrid items-center">
        {value === null ? (
          <div aria-hidden="true" className="h-1.5 rounded-full bg-bg-soft-200" />
        ) : (
          <Meter
            value={value}
            min={0}
            max={5}
            aria-label={text(label)}
            getValueLabel={(rating) => `${rating.toFixed(1)}/5`}
          >
            <MeterTrack className="block h-1.5 overflow-hidden rounded-full bg-bg-soft-200">
              <MeterIndicator className="block h-full rounded-full bg-primary-base" />
            </MeterTrack>
          </Meter>
        )}
        <span
          aria-hidden={value !== null}
          className="flex items-center justify-end gap-1 text-label-sm tabular-nums"
        >
          {value === null ? (
            <>
              <span className="sr-only">{text("Not rated")}</span>
              <span aria-hidden="true">—</span>
            </>
          ) : (
            <>
              {value.toFixed(1)}
              <RiStarFill aria-hidden="true" className="size-4 text-primary-base" />
            </>
          )}
        </span>
      </dd>
    </div>
  );
}

function AverageRatingsSection({ lecturer }: { lecturer: LecturerDetail["lecturer"] }) {
  const { text } = useLocale("lecturers");
  const rows: [string, number | null][] = [
    ["Clarity", lecturer.clarityAverage],
    ["Support", lecturer.supportAverage],
    ["Organization", lecturer.organizationAverage],
  ];
  return (
    <section aria-label={text("Average ratings")} className="mt-4 sm:mt-6">
      <Typography as="h2" variant="subtitle2" className="mb-0">
        {text("Average ratings")}
      </Typography>
      <dl className="mb-0 mt-3 grid max-w-lg gap-x-3 gap-y-2.5 [grid-template-columns:auto_minmax(0,1fr)_auto]">
        {rows.map(([label, value]) => (
          <AverageRatingRow key={label} label={label} value={value} />
        ))}
      </dl>
    </section>
  );
}

function CourseFilterSelect({
  courseFilterId,
  courses,
  courseId,
  selectedCourse,
  onCourseChange,
}: {
  courseFilterId: string;
  courses: LecturerDetail["lecturer"]["courses"];
  courseId: CourseId | null;
  selectedCourse?: LecturerDetail["lecturer"]["courses"][number];
  onCourseChange: (value: CourseId | null) => void;
}) {
  const { text, language } = useLocale("lecturers");
  return (
    <Select.Root
      variant="compact"
      value={courseId ?? "all"}
      onValueChange={(value) => onCourseChange(courses.find(({ id }) => id === value)?.id ?? null)}
    >
      <Select.Trigger
        id={courseFilterId}
        aria-label={text("Course filter")}
        className="h-9 min-h-9 max-w-44 flex-1 sm:flex-none"
      >
        <span className="min-w-0 truncate">
          <Select.Value>
            {selectedCourse
              ? `${selectedCourse.code} · ${courseDisplayName(selectedCourse, language)}`
              : text("All courses")}
          </Select.Value>
        </span>
      </Select.Trigger>
      <Select.Content className="w-[min(20rem,var(--available-width))] max-w-[calc(100vw-1rem)]">
        <Select.Item value="all">{text("All courses")}</Select.Item>
        {courses.map((course) => (
          <Select.Item key={course.id} value={course.id}>
            <span className="min-w-0 wrap-anywhere whitespace-normal">
              {course.code} · {courseDisplayName(course, language)}
            </span>
          </Select.Item>
        ))}
      </Select.Content>
    </Select.Root>
  );
}

function ReviewsFilterToolbar({
  courseFilterId,
  courses,
  courseId,
  selectedCourse,
  reviewOrder,
  onCourseChange,
  onOrderChange,
}: {
  courseFilterId: string;
  courses: LecturerDetail["lecturer"]["courses"];
  courseId: CourseId | null;
  selectedCourse?: LecturerDetail["lecturer"]["courses"][number];
  reviewOrder: ReviewOrder;
  onCourseChange: (value: CourseId | null) => void;
  onOrderChange: (value: ReviewOrder) => void;
}) {
  const { text } = useLocale("lecturers");
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <Typography as="h2" variant="subtitle2" className="mb-0">
        {text("Reviews")}
      </Typography>
      <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto">
        <Typography
          as="label"
          variant="labelSmall"
          htmlFor={courseFilterId}
          className="sr-only sm:not-sr-only sm:shrink-0"
        >
          <span className="sm:text-text-sub-600">{text("Course")}</span>
        </Typography>
        <CourseFilterSelect
          courseFilterId={courseFilterId}
          courses={courses}
          courseId={courseId}
          selectedCourse={selectedCourse}
          onCourseChange={onCourseChange}
        />
        <ReviewSortMenu kind="review" value={reviewOrder} onValueChange={onOrderChange} />
      </div>
    </div>
  );
}

function EmptyReviewsState({
  hasCourseFilter,
  onWriteReview,
  onClearFilter,
}: {
  hasCourseFilter: boolean;
  onWriteReview: () => void;
  onClearFilter: () => void;
}) {
  const { text } = useLocale("lecturers");
  return (
    <EmptyState.Root align="center">
      <EmptyState.Title>
        {text(hasCourseFilter ? "No reviews for this course" : "No reviews yet")}
      </EmptyState.Title>
      <EmptyState.Actions>
        <FancyButton.Root compact className="h-9" onClick={onWriteReview}>
          <Typography as="span" variant="paragraph">
            {text("Write a review")}
          </Typography>
        </FancyButton.Root>
        {hasCourseFilter && (
          <Button.Root variant="neutral" mode="ghost" size="small" onClick={onClearFilter}>
            {text("Clear course filter")}
          </Button.Root>
        )}
      </EmptyState.Actions>
    </EmptyState.Root>
  );
}

function useReviewLikes(lecturerId: string) {
  const { text } = useLocale("lecturers");
  const queryClient = useQueryClient();
  const storedBrowserId = useBrowserId();
  const browserId = storedBrowserId || null;
  const likesQuery = useQuery({
    ...lecturerBrowserLikesQueryOptions(browserId ?? ""),
    enabled: browserId !== null,
  });
  const [pendingLikes, setPendingLikes] = useState<Readonly<Record<string, boolean>>>({});
  const [likeError, setLikeError] = useState<unknown>(null);
  const [likeQueue] = useState(() =>
    createReviewLikeQueue({
      sync: ({ reviewId, browserId: id, liked }) =>
        updateReviewLike({ data: { reviewId, browserId: id, liked } }),
      onResult: (result, intent) =>
        applyReviewLikeResult(queryClient, {
          browserId: intent.browserId,
          lecturerId: intent.lecturerId,
          result,
        }),
      onChange: setPendingLikes,
      onError: (_intent, error) => setLikeError(error),
    }),
  );

  let error = "";
  if (storedBrowserId === false) error = text("Enable browser storage to like reviews.");
  else if (likeError !== null) error = likeErrorMessage(likeError, text);
  else if (likesQuery.isError) error = text("Could not update like. Please try again.");

  return {
    browserId,
    error,
    likedReviews: likesQuery.data ?? [],
    pendingLikes,
    canLike: browserId !== null && !likesQuery.isPending && !likesQuery.isError,
    toggle: (reviewId: string, liked: boolean) => {
      if (!browserId) return;
      setLikeError(null);
      likeQueue.toggle({ reviewId, browserId, lecturerId, liked });
    },
  };
}

export function LecturerDetailPage({ lecturerId }: { lecturerId: string }) {
  const { data } = useSuspenseQuery(lecturerDetailQueryOptions(lecturerId));
  const { text, language } = useLocale("lecturers");
  const courseFilterId = useId();
  const likes = useReviewLikes(lecturerId);
  const [reviewOrder, setReviewOrder] = useState<ReviewOrder>(defaultReviewOrder);
  const [courseId, setCourseId] = useState<CourseId | null>(null);
  const reviewQuery = useInfiniteQuery(
    lecturerReviewsQueryOptions(lecturerId, courseId, reviewOrder),
  );
  const publishedReviews = reviewQuery.data?.pages.flatMap((page) => page.reviews) ?? [];
  const publishedIds = new Set(publishedReviews.map(({ id }) => id));
  const selectedCourse = data.lecturer.courses.find(({ id }) => id === courseId);
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [pendingConfirmation, setPendingConfirmation] = useState<"tracked" | "untracked" | null>(
    null,
  );
  const { pendingReviews, trackPendingReview } = usePendingReviews(lecturerId, publishedIds);

  const handleReviewSubmitted: ComponentProps<typeof ReviewSubmissionDialog>["onSubmitted"] = ({
    reviewId,
    status,
  }) => {
    setReviewDialogOpen(false);
    if (status === "published") {
      toast.custom(() => <SuccessToast message={text("Your review is published.")} />);
      return;
    }
    setPendingConfirmation(trackPendingReview(reviewId) ? "tracked" : "untracked");
  };

  const emptyReviews = (
    <EmptyReviewsState
      hasCourseFilter={courseId !== null}
      onWriteReview={() => setReviewDialogOpen(true)}
      onClearFilter={() => setCourseId(null)}
    />
  );

  const reviewList = (
    <ReviewList
      reviews={publishedReviews}
      pendingReviews={pendingReviews}
      language={language}
      emptyState={reviewQuery.isPending || reviewQuery.isError ? null : emptyReviews}
      likedReviews={likes.likedReviews}
      pendingLikes={likes.pendingLikes}
      canLike={likes.canLike}
      onLike={likes.toggle}
    />
  );

  return (
    <main className="min-h-[calc(100dvh-var(--app-header-height))] bg-bg-white-0 px-5 py-5 text-text-strong-950 sm:px-8 sm:py-12 lg:px-12 lg:py-8">
      <div className="mx-auto max-w-4xl">
        <LinkBack />
        <LecturerDetailHeader
          lecturer={data.lecturer}
          onWriteReview={() => setReviewDialogOpen(true)}
        />
        <LecturerCoursesSection lecturer={data.lecturer} />
        <AverageRatingsSection lecturer={data.lecturer} />
        <section aria-label={text("Reviews")} className="mt-4 sm:mt-6">
          <ReviewsFilterToolbar
            courseFilterId={courseFilterId}
            courses={data.lecturer.courses}
            courseId={courseId}
            selectedCourse={selectedCourse}
            reviewOrder={reviewOrder}
            onCourseChange={setCourseId}
            onOrderChange={setReviewOrder}
          />
          {likes.error && (
            <Typography as="p" variant="paragraph" color="danger" role="alert" className="mb-3">
              {likes.error}
            </Typography>
          )}
          {reviewList}
          <ReviewFeedPagination key={JSON.stringify([courseId, reviewOrder])} query={reviewQuery} />
        </section>
      </div>
      <ReviewSubmissionDialog
        initialCourse={selectedCourse}
        taughtCourses={data.lecturer.taughtCourses}
        lecturerId={data.lecturer.id}
        lecturerName={data.lecturer.name}
        courseId={courseId ?? ""}
        browserId={likes.browserId}
        open={reviewDialogOpen}
        onClose={() => setReviewDialogOpen(false)}
        onSubmitted={handleReviewSubmitted}
      />
      <PendingReviewConfirmation
        open={pendingConfirmation !== null}
        tracked={pendingConfirmation === "tracked"}
        onClose={() => setPendingConfirmation(null)}
      />
    </main>
  );
}

function PendingReviewConfirmation({
  open,
  tracked,
  onClose,
}: {
  open: boolean;
  tracked: boolean;
  onClose: () => void;
}) {
  return (
    <Modal.Root
      open={open}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Modal.Content showClose={false}>
        <PendingReviewConfirmationContent tracked={tracked} />
      </Modal.Content>
    </Modal.Root>
  );
}

function PendingReviewConfirmationContent({ tracked }: { tracked: boolean }) {
  const { text } = useLocale("lecturers");
  return (
    <>
      <Modal.Header>
        <Modal.Title asChild>
          <Typography as="h2" variant="subtitle2" className="m-0">
            {text("Your review is pending moderator review.")}
          </Typography>
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Modal.Description asChild>
          <Typography as="p" variant="paragraph" color="muted" className="m-0">
            {text("A moderator checks reviews before they appear publicly.")}
            {tracked && (
              <> {text("Your review will appear here marked as pending until it is approved.")}</>
            )}
          </Typography>
        </Modal.Description>
      </Modal.Body>
      <Modal.Footer>
        <Modal.Close asChild>
          <Button.Root>{text("Got it")}</Button.Root>
        </Modal.Close>
      </Modal.Footer>
    </>
  );
}

function LinkBack() {
  const { text } = useLocale("lecturers");
  const lecturersSearch = useLocation({
    select: (location) => location.state.lecturersSearch,
  });
  const router = useRouter();
  const search = lecturersSearch ? validateLecturerSearch(lecturersSearch) : {};
  return (
    <Link
      to="/lecturers"
      search={search}
      // Coming from the directory, step back through history so the router restores its scroll.
      onClick={(event) => {
        if (!lecturersSearch) return;
        event.preventDefault();
        router.history.back();
      }}
      className="inline-flex h-9 items-center gap-2 rounded-md text-label-sm text-text-sub-600 hover:text-text-strong-950 focus-visible:outline-2 focus-visible:outline-primary-base"
    >
      <RiArrowLeftLine aria-hidden="true" className="size-4" />
      <Typography as="span" variant="label">
        {text("Back to lecturers")}
      </Typography>
    </Link>
  );
}
