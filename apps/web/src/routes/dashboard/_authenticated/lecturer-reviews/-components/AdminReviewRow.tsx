import { RiStarFill } from "@remixicon/react";
import { CourseChip } from "@/ui/course-chip";
import {
  AdminTableAction,
  AdminTableInspectButton,
  AdminTableMeta,
  AdminTableRow,
} from "@/routes/dashboard/_authenticated/-components/AdminTable";
import { Typography } from "@/ui/typography";
import { useLocale } from "@/useLocale";
import { formatAbsoluteTime, formatDate } from "@/date-format";
import type { loadModerationReviews } from "@/server/reviews/handler";
import { createSearchHighlight } from "../../-client/search-highlight";
import { pendingReasonLabels, reviewActions, reviewState } from "@/server/reviews/moderation";
import type { ReviewAction } from "@/server/reviews/moderation";
import { reviewSearchFields } from "@/server/reviews/schemas";
import { EnumBadge } from "@/routes/dashboard/_authenticated/-components/EnumBadge";
import {
  isDeliberateClick,
  reviewActionDisplay,
  reviewRowId,
  reviewStatusAppearance,
} from "./review-actions";

const Highlight = createSearchHighlight(reviewSearchFields);

export const reviewTableColumns = "lg:grid-cols-[minmax(190px,1.05fr)_minmax(0,2fr)_104px_148px]";

export type AdminReview = Awaited<ReturnType<typeof loadModerationReviews>>["rows"][number];

export function AdminReviewRow({
  review,
  selected,
  onSelect,
  onAction,
}: {
  review: AdminReview;
  selected: boolean;
  onSelect: () => void;
  onAction: (action: ReviewAction) => void;
}) {
  const { language } = useLocale("notifications");
  const state = reviewState(review);
  const label = `${review.lecturerName} · ${review.authorName}`;
  const overall = (review.clarity + review.support + review.organization) / 3;
  const ratingDetails = `Clarity ${review.clarity}/5 · Support ${review.support}/5 · Organization ${review.organization}/5`;
  const courseNameField = language === "en" ? "courseNameEn" : "courseNameId";
  const courseName = review[courseNameField];
  const createdMs = review.createdAt.getTime();
  const submittedAt = formatDate(createdMs, language);
  const submittedTitle = formatAbsoluteTime(createdMs, language);
  const heldFor = state === "pending" ? pendingReasonLabels(review.pendingReasons).join(" · ") : "";

  return (
    <AdminTableRow
      id={reviewRowId(review.id)}
      selected={selected}
      onSelect={onSelect}
      // J and K move the selection between lg and xl too, where a click opens the drawer instead.
      className={`scroll-mt-10 lg:data-[selected=true]:bg-primary-alpha-16 ${reviewTableColumns}`}
    >
      <div className="min-w-0 lg:space-y-1">
        <div className="flex items-center gap-2">
          <AdminTableInspectButton
            ariaLabel={`Inspect ${label}`}
            selected={selected}
            onSelect={onSelect}
          >
            <Highlight field="lecturerName">{review.lecturerName}</Highlight>
          </AdminTableInspectButton>
          <EnumBadge appearance={reviewStatusAppearance[state]} />
        </div>
        <ReviewMobileMeta
          review={review}
          courseName={courseName}
          overall={overall}
          ratingDetails={ratingDetails}
          submittedAt={submittedAt}
          submittedTitle={submittedTitle}
        />
        {heldFor && (
          <AdminTableMeta>
            <span className="truncate">Held for: {heldFor}</span>
          </AdminTableMeta>
        )}
        <div className="hidden lg:contents lg:[&>span]:mb-1">
          <CourseChip
            muted
            code={review.courseCode}
            name={courseName}
            codeContent={<Highlight field="courseCode">{review.courseCode}</Highlight>}
            nameContent={<Highlight field={courseNameField}>{courseName}</Highlight>}
          />
          <div className="flex min-w-0 items-center gap-1.5">
            <Typography
              as="time"
              variant="caption"
              color="muted"
              className="shrink-0 tabular-nums"
              dateTime={review.createdAt.toISOString()}
              title={submittedTitle}
            >
              {submittedAt}
            </Typography>
            <Typography as="span" variant="caption" color="muted" aria-hidden="true">
              ·
            </Typography>
            <Typography as="span" variant="caption" color="muted" className="min-w-0 truncate">
              <Highlight field="termLabel">{review.termLabel}</Highlight>
            </Typography>
          </div>
        </div>
      </div>

      <ReviewDesktopExcerpt review={review} heldFor={heldFor} />

      <div
        className="hidden items-center gap-1 text-label-sm text-text-strong-950 tabular-nums lg:flex"
        title={ratingDetails}
      >
        <RiStarFill className="size-3.5 text-warning-base" aria-hidden="true" />
        <span>{overall.toFixed(1)}</span>
      </div>

      <div className="hidden items-center justify-end gap-1 lg:flex">
        {reviewActions(state).map((action) => {
          const { label: actionLabel, Icon, tone } = reviewActionDisplay[action];
          return (
            <AdminTableAction
              key={action}
              label={actionLabel}
              variant={tone}
              onClick={(event) => {
                if (isDeliberateClick(event)) onAction(action);
              }}
            >
              <Icon aria-hidden="true" className="size-3.5" />
            </AdminTableAction>
          );
        })}
      </div>
    </AdminTableRow>
  );
}

function ReviewDesktopExcerpt({ review, heldFor }: { review: AdminReview; heldFor: string }) {
  return (
    <div className="hidden min-w-0 lg:block">
      <Typography
        color="strong"
        className={
          // oxlint-disable-next-line shadcn/no-restyle -- moderation row body tuned to 13px alongside its two-line clamp; no label scale matches
          "whitespace-pre-wrap break-words text-[13px] xl:line-clamp-2"
        }
      >
        <Highlight field="body">{review.body}</Highlight>
      </Typography>
      <Typography variant="caption" color="muted" className="mt-1 block">
        <Highlight field="authorName">{review.authorName}</Highlight>
        {heldFor && ` · Held for: ${heldFor}`}
      </Typography>
    </div>
  );
}

function ReviewMobileMeta({
  review,
  courseName,
  overall,
  ratingDetails,
  submittedAt,
  submittedTitle,
}: {
  review: AdminReview;
  courseName: string;
  overall: number;
  ratingDetails: string;
  submittedAt: string;
  submittedTitle: string;
}) {
  const excerpt = `${review.authorName} · ${review.body}`;
  return (
    <AdminTableMeta>
      <span
        className="inline-flex shrink-0 items-center gap-0.5 tabular-nums"
        title={ratingDetails}
      >
        <RiStarFill className="size-3 text-warning-base" aria-hidden="true" />
        {overall.toFixed(1)}
      </span>
      <span className="shrink-0 font-mono" title={`${courseName} · ${review.termLabel}`}>
        <Highlight field="courseCode">{review.courseCode}</Highlight>
      </span>
      <time
        className="shrink-0 tabular-nums"
        dateTime={review.createdAt.toISOString()}
        title={submittedTitle}
      >
        {submittedAt}
      </time>
      <span className="truncate" title={excerpt}>
        · <Highlight field="authorName">{review.authorName}</Highlight> ·{" "}
        <Highlight field="body">{review.body}</Highlight>
      </span>
    </AdminTableMeta>
  );
}
