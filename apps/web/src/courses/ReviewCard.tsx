import type { ReactNode } from "react";
import { RiStarFill } from "@remixicon/react";
import { formatDate } from "@/date-format";
import { Typography } from "@/ui/typography";
import { useLocale } from "@/useLocale";

type ReviewSummary = {
  id: string;
  body: string;
  clarity: number;
  support: number;
  organization: number;
  authorName: string;
  termLabel: string;
};

function ReviewAspectRatings({
  review,
  pending = false,
  namespace,
}: {
  review: Pick<ReviewSummary, "clarity" | "support" | "organization">;
  pending?: boolean;
  namespace?: Parameters<typeof useLocale>[0];
}) {
  const { text } = useLocale(namespace);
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

export function ReviewCard({
  review,
  id,
  className = "py-3 sm:py-4",
  namespace,
  language,
  date,
  course,
  action,
  pending = false,
}: {
  review: ReviewSummary;
  id?: string;
  className?: string;
  namespace?: Parameters<typeof useLocale>[0];
  language?: "id" | "en";
  date?: Date;
  course?: ReactNode;
  action?: ReactNode;
  pending?: boolean;
}) {
  const { text } = useLocale(namespace);
  const author =
    review.authorName.toLowerCase() === "anonymous" ? text("Anonymous") : review.authorName;

  return (
    <article id={id} className={`min-w-0 ${className}`}>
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
      {course && <div className="mt-2">{course}</div>}
      <ReviewAspectRatings review={review} pending={pending} namespace={namespace} />
      <footer
        className={
          action
            ? "mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2"
            : "mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1"
        }
      >
        <div
          className={
            action
              ? "flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1 max-[359px]:basis-full"
              : "contents"
          }
        >
          <Typography
            as="span"
            variant="labelSmall"
            color={pending ? "muted" : "inherit"}
            className="min-w-0 wrap-anywhere"
          >
            {author}
          </Typography>
          {date && language ? (
            <>
              <Typography as="time" variant="caption" color="muted" dateTime={date.toISOString()}>
                {formatDate(date.getTime(), language)}
              </Typography>
              <span className="inline-flex min-w-0 items-baseline gap-x-1.5">
                <Typography as="span" variant="caption" color="muted" aria-hidden="true">
                  ·
                </Typography>
                <Typography as="span" variant="caption" color="muted" className="min-w-0">
                  {review.termLabel}
                </Typography>
              </span>
            </>
          ) : (
            <Typography as="time" variant="caption" color="muted">
              {review.termLabel}
            </Typography>
          )}
        </div>
        {action && <div className="flex shrink-0 items-center max-[359px]:ml-auto">{action}</div>}
      </footer>
    </article>
  );
}
