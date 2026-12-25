import { useId } from "react";
import { RiBookOpenLine, RiDeleteBinLine, RiHistoryLine } from "@remixicon/react";
import type { CurriculumCourse } from "@g13/domain/curricula";
import { creditsFor, semesterLabel } from "@/courses/course-utils";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { EmptyState } from "@/ui/empty-state";
import { FormInput } from "@/ui/form-control";
import { Typography } from "@/ui/typography";
import { useLocale } from "@/useLocale";
import { historyStatusAppearance } from "../-shared/appearance";
import { parseSksLimit } from "../-shared/checks";
import type { CreditSummary } from "../-shared/checks";
import type { HistoryEntry, HistoryStatus, PraKrsDraft } from "../-shared/draft";
import { HistoryStatusSelect, StatusBadge } from "./PraKrsBadge";

function courseCountLabel(count: number, text: ReturnType<typeof useLocale>["text"]) {
  return text(count === 1 ? "{{count}} course" : "{{count}} courses", { count });
}

export function TermDetailsCard({
  draft,
  onChange,
  showValidation,
}: {
  draft: PraKrsDraft;
  onChange: (patch: Partial<Pick<PraKrsDraft, "academicYear" | "semester" | "sksLimit">>) => void;
  showValidation: boolean;
}) {
  const { text } = useLocale("praKrs");
  const yearId = useId();
  const semesterId = useId();
  const limitId = useId();
  const limitState = parseSksLimit(draft.sksLimit);
  const yearMissing = showValidation && !draft.academicYear.trim();
  const semesterMissing = showValidation && !draft.semester.trim();

  return (
    <section className="space-y-4 rounded-2xl border border-stroke-soft-200 bg-bg-white-0 p-4 sm:p-5">
      <Typography as="h2" variant="subtitle1" color="strong">
        {text("Upcoming semester")}
      </Typography>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <label htmlFor={yearId} className="block">
            <Typography as="span" variant="labelSmall" color="strong">
              {text("Academic year")}
            </Typography>
          </label>
          <FormInput
            id={yearId}
            value={draft.academicYear}
            onValueChange={(academicYear) => onChange({ academicYear })}
            placeholder={text("e.g. 2026/2027")}
            aria-invalid={yearMissing || undefined}
          />
          {yearMissing ? (
            <Typography as="p" variant="caption" color="danger" role="alert">
              {text("Academic year is required.")}
            </Typography>
          ) : (
            <Typography as="p" variant="caption" color="muted">
              {text("Required for printing")}
            </Typography>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor={semesterId} className="block">
            <Typography as="span" variant="labelSmall" color="strong">
              {text("Semester label")}
            </Typography>
          </label>
          <FormInput
            id={semesterId}
            value={draft.semester}
            onValueChange={(semester) => onChange({ semester })}
            placeholder={text("e.g. Gasal / Odd")}
            aria-invalid={semesterMissing || undefined}
          />
          {semesterMissing ? (
            <Typography as="p" variant="caption" color="danger" role="alert">
              {text("Semester label is required.")}
            </Typography>
          ) : (
            <Typography as="p" variant="caption" color="muted">
              {text("Required for printing")}
            </Typography>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor={limitId} className="block">
            <Typography as="span" variant="labelSmall" color="strong">
              {text("SKS limit (optional)")}
            </Typography>
          </label>
          <FormInput
            id={limitId}
            inputMode="numeric"
            value={draft.sksLimit}
            onValueChange={(sksLimit) => onChange({ sksLimit })}
            placeholder={text("e.g. 24")}
            aria-invalid={limitState.kind === "invalid" || undefined}
          />
          {limitState.kind === "invalid" ? (
            <Typography as="p" variant="caption" color="danger" role="alert">
              {text("Enter a whole number greater than 0.")}
            </Typography>
          ) : (
            <Typography as="p" variant="caption" color="muted">
              {text(
                "Enter your own limit from KHS or SIMASTER. This app never calculates or assumes an SKS entitlement.",
              )}
            </Typography>
          )}
        </div>
      </div>
    </section>
  );
}

export function HistoryListCard({
  history,
  courseById,
  onUpdateStatus,
  onRemove,
}: {
  history: readonly HistoryEntry[];
  courseById: ReadonlyMap<string, CurriculumCourse>;
  onUpdateStatus: (courseId: string, status: HistoryStatus) => void;
  onRemove: (courseId: string) => void;
}) {
  const { text, courseName } = useLocale("praKrs");
  return (
    <section className="rounded-2xl border border-stroke-soft-200 bg-bg-white-0">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stroke-soft-200 p-4 sm:p-5">
        <div className="space-y-1">
          <Typography as="h2" variant="subtitle1" color="strong">
            {text("Academic history")}
          </Typography>
          <Typography as="p" variant="caption" color="muted">
            {text(
              "Record courses you have passed, are currently taking, or took without passing. Grades are not collected.",
            )}
          </Typography>
        </div>
        <Badge.Root variant="light" size="medium">
          <span className="tabular-nums">{courseCountLabel(history.length, text)}</span>
        </Badge.Root>
      </div>

      {history.length === 0 ? (
        <div className="px-4 sm:px-5">
          <EmptyState.Root align="center">
            <EmptyState.Icon>
              <RiHistoryLine />
            </EmptyState.Icon>
            <EmptyState.Title>{text("No history courses yet")}</EmptyState.Title>
            <EmptyState.Description>
              {text(
                "Add courses you have taken above, or import passed courses from a saved Roadmap draft.",
              )}
            </EmptyState.Description>
          </EmptyState.Root>
        </div>
      ) : (
        <ul className="divide-y divide-stroke-soft-200">
          {history.map((entry) => {
            const course = courseById.get(entry.courseId) ?? null;
            const title = course ? courseName(course) : entry.courseId;
            const credits = course ? creditsFor(course) : null;
            return (
              <li
                key={entry.courseId}
                className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Typography
                      as="span"
                      variant="label"
                      color="strong"
                      className="min-w-0 break-words"
                    >
                      {title}
                    </Typography>
                    {course?.code && (
                      <Typography
                        as="span"
                        variant="caption"
                        color="muted"
                        className="tabular-nums"
                      >
                        {course.code}
                      </Typography>
                    )}
                    {!course && (
                      <Badge.Root variant="warning" size="medium">
                        {text("No longer in catalog")}
                      </Badge.Root>
                    )}
                  </div>
                  {course && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Typography as="span" variant="caption" color="muted">
                        {text("Recommended: {{placement}}", {
                          placement: semesterLabel(course, text),
                        })}
                      </Typography>
                      {credits === null ? (
                        <Badge.Root variant="light" size="medium">
                          {text("Unknown SKS")}
                        </Badge.Root>
                      ) : (
                        <Badge.Root variant="lighter" size="medium">
                          <span className="tabular-nums">
                            {text("{{count}} SKS", { count: credits })}
                          </span>
                        </Badge.Root>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <HistoryStatusSelect
                    value={entry.status}
                    onValueChange={(next) => onUpdateStatus(entry.courseId, next)}
                    ariaLabel={text("Status for {{course}}", { course: title })}
                  />
                  <Button.Root
                    variant="neutral"
                    mode="ghost"
                    size="small"
                    iconOnly
                    aria-label={text("Remove {{course}} from history", { course: title })}
                    onClick={() => onRemove(entry.courseId)}
                  >
                    <RiDeleteBinLine aria-hidden="true" className="size-4" />
                  </Button.Root>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function UpcomingPlanCard({
  credits,
  historyStatusById,
  onRemove,
}: {
  credits: CreditSummary;
  historyStatusById: ReadonlyMap<string, HistoryStatus>;
  onRemove: (courseId: string) => void;
}) {
  const { text, courseName } = useLocale("praKrs");
  return (
    <section className="rounded-2xl border border-stroke-soft-200 bg-bg-white-0">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stroke-soft-200 p-4 sm:p-5">
        <div className="space-y-1">
          <Typography as="h2" variant="subtitle1" color="strong">
            {text("Upcoming plan")}
          </Typography>
          <Typography as="p" variant="caption" color="muted">
            {text(
              "A course from your history may also appear once in this plan (for example, when retaking a course).",
            )}
          </Typography>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge.Root variant="light" size="medium">
            <span className="tabular-nums">{courseCountLabel(credits.items.length, text)}</span>
          </Badge.Root>
          <Badge.Root variant={credits.isPartial ? "warning" : "information"} size="medium">
            <span className="tabular-nums">
              {credits.isPartial ? text("Known SKS subtotal") : text("Total planned SKS")}:{" "}
              {text("{{count}} SKS", { count: credits.knownCredits })}
            </span>
          </Badge.Root>
        </div>
      </div>

      {credits.items.length === 0 ? (
        <div className="px-4 sm:px-5">
          <EmptyState.Root align="center">
            <EmptyState.Icon>
              <RiBookOpenLine />
            </EmptyState.Icon>
            <EmptyState.Title>{text("No planned courses yet")}</EmptyState.Title>
            <EmptyState.Description>
              {text("Add at least one course from the picker to prepare your Pra-KRS summary.")}
            </EmptyState.Description>
          </EmptyState.Root>
        </div>
      ) : (
        <ul className="divide-y divide-stroke-soft-200">
          {credits.items.map((item) => {
            const title = item.course ? courseName(item.course) : item.courseId;
            const historyStatus = historyStatusById.get(item.courseId);
            return (
              <li
                key={item.courseId}
                className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Typography
                      as="span"
                      variant="label"
                      color="strong"
                      className="min-w-0 break-words"
                    >
                      {title}
                    </Typography>
                    {item.course?.code && (
                      <Typography
                        as="span"
                        variant="caption"
                        color="muted"
                        className="tabular-nums"
                      >
                        {item.course.code}
                      </Typography>
                    )}
                    {!item.course && (
                      <Badge.Root variant="warning" size="medium">
                        {text("No longer in catalog")}
                      </Badge.Root>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {item.course && (
                      <Typography as="span" variant="caption" color="muted">
                        {text("Recommended: {{placement}}", {
                          placement: semesterLabel(item.course, text),
                        })}
                      </Typography>
                    )}
                    {item.credits === null ? (
                      <Badge.Root variant="light" size="medium">
                        {text("Unknown SKS")}
                      </Badge.Root>
                    ) : (
                      <Badge.Root variant="lighter" size="medium">
                        <span className="tabular-nums">
                          {text("{{count}} SKS", { count: item.credits })}
                        </span>
                      </Badge.Root>
                    )}
                    {historyStatus && (
                      <span className="inline-flex items-center gap-1.5">
                        <Typography as="span" variant="caption" color="muted">
                          {text("Also in history:")}
                        </Typography>
                        <StatusBadge appearance={historyStatusAppearance[historyStatus]} />
                      </span>
                    )}
                  </div>
                </div>

                <Button.Root
                  variant="neutral"
                  mode="ghost"
                  size="small"
                  iconOnly
                  aria-label={text("Remove {{course}} from plan", { course: title })}
                  onClick={() => onRemove(item.courseId)}
                >
                  <RiDeleteBinLine aria-hidden="true" className="size-4" />
                </Button.Root>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
