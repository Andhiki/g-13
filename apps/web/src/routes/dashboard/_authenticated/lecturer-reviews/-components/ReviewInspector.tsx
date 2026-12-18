import type { ReviewId } from "@g13/domain/reviews";
import { useEffect, useRef, useState } from "react";
import { RiLockLine } from "@remixicon/react";
import {
  AdminInspectorActions,
  AdminInspectorMeta,
  AdminInspectorMetaRow,
  AdminInspectorPanel,
} from "@/routes/dashboard/_authenticated/-components/AdminInspector";
import { Button } from "@/ui/button";
import { RatingStars } from "@/ui/rating-stars";
import { Typography } from "@/ui/typography";
import { pendingReasonLabels, reviewActions, reviewState } from "@/server/reviews/moderation";
import type { ModerateReviewInput, ReviewState } from "@/server/reviews/moderation";
import { formatAbsoluteTime, formatAge, formatDate } from "@/date-format";
import { useLocale } from "@/useLocale";
import type { loadModerationReviews } from "@/server/reviews/handler";
import { reviewActionDisplay } from "./review-actions";
import { ReviewStatusBadge } from "./ReviewStatusBadge";

type Review = Awaited<ReturnType<typeof loadModerationReviews>>["rows"][number];

function ReviewInspectorFooter({
  state,
  reviewId,
  label,
  onAction,
}: {
  state: ReviewState;
  reviewId: ReviewId;
  label: string;
  onAction: (input: ModerateReviewInput, label: string) => void;
}) {
  const actions = reviewActions(state);
  if (!actions.length) {
    return (
      <div className="flex items-center justify-center gap-1.5 py-1">
        <RiLockLine className="size-3.5" />
        <Typography variant="caption" color="muted">
          Read only
        </Typography>
      </div>
    );
  }
  return (
    <AdminInspectorActions
      actions={actions.map((action) => ({
        ...reviewActionDisplay[action],
        onClick: () => onAction({ reviewId, action }, label),
      }))}
    />
  );
}

function ReviewRatingsSection({
  overall,
  clarity,
  support,
  organization,
}: {
  overall: number;
  clarity: number;
  support: number;
  organization: number;
}) {
  const aspects = [
    ["Clarity", clarity],
    ["Support", support],
    ["Organization", organization],
  ] as const;

  return (
    <section className="border-t border-stroke-soft-200 pt-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <Typography as="h3" variant="labelSmall">
          Ratings
        </Typography>
        <div className="flex items-center gap-2">
          <RatingStars
            value={overall}
            size="sm"
            label={`Overall rating: ${overall.toFixed(1)} of 5`}
          />
          <Typography variant="labelSmall" className="tabular-nums">
            {overall.toFixed(1)}
          </Typography>
        </div>
      </div>
      <dl className="space-y-2.5">
        {aspects.map(([name, value]) => (
          <div key={name} className="flex items-center justify-between gap-2 text-paragraph-xs">
            <dt className="text-text-sub-600">{name}</dt>
            <dd className="flex items-center gap-2 tabular-nums">
              <RatingStars value={value} size="xs" label={`${name} rating: ${value} of 5`} />
              <span className="w-4 text-right text-text-sub-600">{value}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function ReviewInspector({
  review,
  onAction,
}: {
  review: Review;
  onAction: (input: ModerateReviewInput, label: string) => void;
}) {
  const { language } = useLocale("notifications");
  const [expanded, setExpanded] = useState(false);
  const [canExpand, setCanExpand] = useState(false);
  const bodyRef = useRef<HTMLParagraphElement>(null);
  const state = reviewState(review);
  const pending = state === "pending";
  const label = `${review.lecturerName} · ${review.authorName}`;
  const overall = (review.clarity + review.support + review.organization) / 3;
  const createdMs = review.createdAt.getTime();
  const heldFor = pendingReasonLabels(review.pendingReasons);

  useEffect(() => {
    const element = bodyRef.current;
    if (!element || expanded) return;
    const measure = () => {
      setCanExpand(element.scrollHeight > element.clientHeight + 1);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [review.body, expanded]);

  const bodyClassName =
    // oxlint-disable-next-line shadcn/no-restyle -- inspector review body runs tighter than caption's default leading for the clamp layout
    `mt-2 whitespace-pre-wrap break-words leading-5 ${expanded ? "" : "line-clamp-3"}`;

  return (
    <AdminInspectorPanel
      title="Review details"
      ariaLabel="Selected review details"
      footer={
        <ReviewInspectorFooter
          state={state}
          reviewId={review.id}
          label={label}
          onAction={onAction}
        />
      }
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <Typography as="h2" variant="label" className="min-w-0">
            {review.lecturerName}
          </Typography>
          <ReviewStatusBadge state={state} />
        </div>
        <Typography variant="caption" color="muted" className="mt-1 block">
          {review.courseCode} · {review.termLabel}
        </Typography>
      </div>
      <AdminInspectorMeta>
        <AdminInspectorMetaRow label="Author" valueClassName="break-words">
          {review.authorName}
        </AdminInspectorMetaRow>
        {pending && heldFor.length > 0 && (
          <AdminInspectorMetaRow label="Held for" valueClassName="break-words">
            {heldFor.join(" · ")}
          </AdminInspectorMetaRow>
        )}
        <AdminInspectorMetaRow label="Submitted" title={formatAbsoluteTime(createdMs, language)}>
          <time dateTime={review.createdAt.toISOString()}>{formatDate(createdMs, language)}</time> ·{" "}
          {formatAge(createdMs, language)}
        </AdminInspectorMetaRow>
      </AdminInspectorMeta>
      <ReviewRatingsSection
        overall={overall}
        clarity={review.clarity}
        support={review.support}
        organization={review.organization}
      />
      <section className="border-t border-stroke-soft-200 pt-4">
        <Typography as="h3" variant="labelSmall" color="strong">
          Experience
        </Typography>
        <Typography ref={bodyRef} variant="caption" color="muted" className={bodyClassName}>
          {review.body}
        </Typography>
        {(canExpand || expanded) && (
          <Button.Root
            size="xxsmall"
            variant="neutral"
            mode="ghost"
            className={
              // oxlint-disable-next-line shadcn/no-restyle -- inline show-more/less toggle: h-6 px-1.5 keeps it a text-height continuation of the clamped body
              "-ml-1.5 mt-1.5 h-6 px-1.5"
            }
            aria-expanded={expanded}
            onClick={() => setExpanded((current) => !current)}
          >
            {expanded ? "Show less" : "Show more"}
          </Button.Root>
        )}
      </section>
    </AdminInspectorPanel>
  );
}
