import { RiAlertLine, RiCheckboxCircleLine, RiInformationLine } from "@remixicon/react";
import type { CurriculumCourse, CurriculumEdition } from "@g13/domain/curricula";
import { Badge } from "@/ui/badge";
import { Table } from "@/ui/table";
import { Typography } from "@/ui/typography";
import { useLocale } from "@/useLocale";
import {
  historyStatusAppearance,
  prerequisiteGapAppearance,
  prerequisiteTimingAppearance,
} from "../-shared/appearance";
import type {
  CreditLimitCheck,
  CreditSummary,
  PrerequisiteCheckResult,
  PrerequisiteWarning,
  PrintValidationResult,
} from "../-shared/checks";
import type { HistoryStatus, PraKrsDraft } from "../-shared/draft";
import { StatusBadge } from "./PraKrsBadge";

function warningMessage(
  warning: PrerequisiteWarning,
  text: ReturnType<typeof useLocale>["text"],
  courseName: (course: CurriculumCourse) => string,
) {
  const course = courseName(warning.course);
  const prerequisite = warning.prerequisite
    ? courseName(warning.prerequisite)
    : warning.prerequisiteId;
  const key =
    warning.status === "in_progress"
      ? "Prerequisite {{prerequisite}} for {{course}} is marked in progress. Confirm you will pass it before taking {{course}}."
      : warning.status === "not_passed"
        ? "Prerequisite {{prerequisite}} for {{course}} is marked previously taken but not passed."
        : "Prerequisite {{prerequisite}} for {{course}} is not in your history.";
  const base = text(key, { prerequisite, course });
  if (warning.timing === "before" && warning.alsoInUpcomingPlan) {
    return `${base} ${text(
      "Selecting {{prerequisite}} in the same upcoming plan does not satisfy a before prerequisite.",
      { prerequisite },
    )}`;
  }
  return base;
}

function AdvisoryChecks({
  credits,
  limitCheck,
  prerequisites,
}: {
  credits: CreditSummary;
  limitCheck: CreditLimitCheck;
  prerequisites: PrerequisiteCheckResult;
}) {
  const { text, courseName } = useLocale("praKrs");
  const hasLimitNotice = limitCheck.exceedsLimit || limitCheck.incompleteCheck;
  const hasWarnings =
    hasLimitNotice || prerequisites.warnings.length > 0 || prerequisites.manualNotices.length > 0;

  return (
    <section className="space-y-3">
      <div className="space-y-0.5">
        <Typography as="h3" variant="subtitle2" color="strong">
          {text("Advisory checks")}
        </Typography>
        <Typography as="p" variant="caption" color="muted" className="print:hidden">
          {text(
            "Warnings never block editing or printing. Confirm all requirements and offerings in SIMASTER.",
          )}
        </Typography>
      </div>

      {!hasWarnings ? (
        <div className="flex items-start gap-2.5 rounded-xl bg-success-lighter px-3.5 py-2.5 text-success-dark">
          <RiCheckboxCircleLine aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <Typography as="p" variant="caption">
            {text(
              "No active warnings from the resolved curriculum data. Still confirm offerings and rules in SIMASTER before submitting KRS.",
            )}
          </Typography>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {hasLimitNotice && limitCheck.limit.kind === "valid" && (
            <li className="space-y-1.5 rounded-xl border border-stroke-soft-200 bg-bg-weak-25 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge.Root variant={limitCheck.exceedsLimit ? "error" : "warning"} size="medium">
                  {text("SKS limit")}
                </Badge.Root>
                {limitCheck.incompleteCheck && (
                  <Badge.Root variant="light" size="medium">
                    {text("Unknown SKS")}
                  </Badge.Root>
                )}
              </div>
              <Typography as="p" variant="caption" color="strong">
                {limitCheck.exceedsLimit && limitCheck.incompleteCheck
                  ? text(
                      "Known planned SKS ({{known}}) already exceeds your entered limit ({{limit}} SKS), and unknown SKS means the full total may be higher.",
                      { known: credits.knownCredits, limit: limitCheck.limit.value },
                    )
                  : limitCheck.exceedsLimit
                    ? text(
                        "Known planned SKS ({{known}}) exceeds your entered limit ({{limit}} SKS).",
                        { known: credits.knownCredits, limit: limitCheck.limit.value },
                      )
                    : text(
                        "Some planned courses have unknown SKS, so the total cannot be fully checked against your {{limit}} SKS limit.",
                        { limit: limitCheck.limit.value },
                      )}
              </Typography>
            </li>
          )}

          {prerequisites.warnings.map((warning) => (
            <li
              key={`${warning.courseId}:${warning.prerequisiteId}:${warning.timing}`}
              className="space-y-1.5 rounded-xl border border-stroke-soft-200 bg-bg-weak-25 p-3"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusBadge appearance={prerequisiteTimingAppearance[warning.timing]} />
                <StatusBadge appearance={prerequisiteGapAppearance[warning.status]} />
              </div>
              <Typography as="p" variant="caption" color="strong">
                {warningMessage(warning, text, courseName)}
              </Typography>
            </li>
          ))}

          {prerequisites.manualNotices.map((notice) => (
            <li
              key={`${notice.courseId}:${notice.rawText}`}
              className="space-y-1.5 rounded-xl border border-stroke-soft-200 bg-bg-weak-25 p-3"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge.Root variant="warning" size="medium">
                  {text("Confirm manually")}
                </Badge.Root>
                <Typography as="span" variant="caption" color="muted">
                  {text("Manual confirmation needed for {{course}}", {
                    course: courseName(notice.course),
                  })}
                </Typography>
              </div>
              <Typography as="p" variant="caption" color="strong">
                {text("Source wording: {{text}}", { text: notice.rawText })}
              </Typography>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PlannedSummarySection({
  credits,
  historyStatusById,
}: {
  credits: CreditSummary;
  historyStatusById: ReadonlyMap<string, HistoryStatus>;
}) {
  const { text, courseName } = useLocale("praKrs");
  const unknownCount = credits.unknownCourseIds.length;
  return (
    <section className="space-y-2.5">
      <Typography as="h3" variant="subtitle2" color="strong">
        {text("Upcoming plan")}
      </Typography>
      {credits.items.length === 0 ? (
        <Typography as="p" variant="caption" color="muted">
          {text("No planned courses yet.")}
        </Typography>
      ) : (
        <Table.Root>
          <Table.Header>
            <Table.Row>
              <Table.Head>{text("Course")}</Table.Head>
              <Table.Head>{text("History status")}</Table.Head>
              <Table.Head className="text-right">{text("SKS")}</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {credits.items.map((item) => {
              const title = item.course ? courseName(item.course) : item.courseId;
              const historyStatus = historyStatusById.get(item.courseId);
              return (
                <Table.Row key={item.courseId}>
                  <Table.Cell className="h-auto py-2.5">
                    <div className="space-y-0.5">
                      <Typography as="span" variant="label" color="strong">
                        {title}
                      </Typography>
                      {item.course?.code && (
                        <Typography
                          as="span"
                          variant="caption"
                          color="muted"
                          className="block tabular-nums"
                        >
                          {item.course.code}
                        </Typography>
                      )}
                      {!item.course && (
                        <div>
                          <Badge.Root variant="warning" size="small">
                            {text("No longer in catalog")}
                          </Badge.Root>
                        </div>
                      )}
                    </div>
                  </Table.Cell>
                  <Table.Cell className="h-auto py-2.5">
                    {historyStatus ? (
                      <StatusBadge appearance={historyStatusAppearance[historyStatus]} />
                    ) : (
                      <Typography as="span" variant="caption" color="muted">
                        —
                      </Typography>
                    )}
                  </Table.Cell>
                  <Table.Cell className="h-auto py-2.5 text-right">
                    <Typography as="span" variant="label" color="strong" className="tabular-nums">
                      {item.credits === null ? text("Unknown") : item.credits}
                    </Typography>
                  </Table.Cell>
                </Table.Row>
              );
            })}
          </Table.Body>
          <tfoot>
            <tr className="border-t border-stroke-soft-200">
              <td colSpan={2} className="px-3 py-2.5">
                <Typography as="span" variant="label" color="strong">
                  {credits.isPartial ? text("Known SKS subtotal") : text("Total planned SKS")}
                </Typography>
              </td>
              <td className="px-3 py-2.5 text-right">
                <Typography as="span" variant="label" color="strong" className="tabular-nums">
                  {credits.knownCredits}
                </Typography>
              </td>
            </tr>
          </tfoot>
        </Table.Root>
      )}
      {credits.isPartial && (
        <Typography as="p" variant="caption" color="muted">
          {text(
            unknownCount === 1
              ? "{{count}} planned course has unknown SKS, so the figure above is a subtotal (not treated as 0)."
              : "{{count}} planned courses have unknown SKS, so the figure above is a subtotal (not treated as 0).",
            { count: unknownCount },
          )}
        </Typography>
      )}
    </section>
  );
}

function HistorySummarySection({
  draft,
  courseById,
}: {
  draft: PraKrsDraft;
  courseById: ReadonlyMap<string, CurriculumCourse>;
}) {
  const { text, courseName } = useLocale("praKrs");
  return (
    <section className="space-y-2.5">
      <Typography as="h3" variant="subtitle2" color="strong">
        {text("Academic history")}
      </Typography>
      {draft.history.length === 0 ? (
        <Typography as="p" variant="caption" color="muted">
          {text("No history entries recorded.")}
        </Typography>
      ) : (
        <Table.Root>
          <Table.Header>
            <Table.Row>
              <Table.Head>{text("Course")}</Table.Head>
              <Table.Head>{text("Status")}</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {draft.history.map((entry) => {
              const course = courseById.get(entry.courseId) ?? null;
              const title = course ? courseName(course) : entry.courseId;
              return (
                <Table.Row key={entry.courseId}>
                  <Table.Cell className="h-auto py-2.5">
                    <div className="space-y-0.5">
                      <Typography as="span" variant="label" color="strong">
                        {title}
                      </Typography>
                      {course?.code && (
                        <Typography
                          as="span"
                          variant="caption"
                          color="muted"
                          className="block tabular-nums"
                        >
                          {course.code}
                        </Typography>
                      )}
                    </div>
                  </Table.Cell>
                  <Table.Cell className="h-auto py-2.5">
                    <StatusBadge appearance={historyStatusAppearance[entry.status]} />
                  </Table.Cell>
                </Table.Row>
              );
            })}
          </Table.Body>
        </Table.Root>
      )}
    </section>
  );
}

export function PraKrsSummary({
  edition,
  draft,
  courseById,
  historyStatusById,
  credits,
  limitCheck,
  prerequisites,
  printValidation,
  showPrintValidation,
}: {
  edition: CurriculumEdition;
  draft: PraKrsDraft;
  courseById: ReadonlyMap<string, CurriculumCourse>;
  historyStatusById: ReadonlyMap<string, HistoryStatus>;
  credits: CreditSummary;
  limitCheck: CreditLimitCheck;
  prerequisites: PrerequisiteCheckResult;
  printValidation: PrintValidationResult;
  showPrintValidation: boolean;
}) {
  const { text } = useLocale("praKrs");
  const issueMessage = {
    missing_academic_year: text("Academic year is required."),
    missing_semester: text("Semester label is required."),
    missing_courses: text("Add at least one course to the upcoming plan."),
  };

  return (
    <article
      aria-label={text("Document summary")}
      className="space-y-5 rounded-2xl border border-stroke-soft-200 bg-bg-white-0 p-5 sm:p-6 print:rounded-none print:border-0 print:p-0"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stroke-soft-200 pb-4">
        <div className="space-y-1">
          <Typography as="h2" variant="title" color="strong">
            {text("Pra-KRS Summary")}
          </Typography>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Badge.Root variant="information" size="medium">
              {text("Kurikulum {{edition}}", { edition: edition.curriculum.edition })}
            </Badge.Root>
            <Typography as="span" variant="caption" color="muted">
              {draft.academicYear.trim() || text("Not set")} ·{" "}
              {draft.semester.trim() || text("Not set")}
            </Typography>
            {limitCheck.limit.kind === "valid" && (
              <Typography as="span" variant="caption" color="muted" className="tabular-nums">
                {text("Student-entered limit: {{limit}} SKS", { limit: limitCheck.limit.value })}
              </Typography>
            )}
          </div>
        </div>
        {printValidation.ready && (
          <div className="print:hidden">
            <Badge.Root variant="success" size="medium">
              {text("Ready to print")}
            </Badge.Root>
          </div>
        )}
      </div>

      {showPrintValidation && !printValidation.ready && (
        <div
          role="alert"
          className="space-y-1.5 rounded-xl bg-error-lighter px-3.5 py-3 text-error-dark print:hidden"
        >
          <div className="flex items-center gap-2">
            <RiAlertLine aria-hidden="true" className="size-4 shrink-0" />
            <Typography as="span" variant="labelSmall">
              {text("Complete the required details before printing:")}
            </Typography>
          </div>
          <ul className="list-disc space-y-0.5 pl-5">
            {printValidation.issues.map((issue) => (
              <li key={issue}>
                <Typography as="span" variant="caption">
                  {issueMessage[issue]}
                </Typography>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex items-start gap-2.5 rounded-xl bg-warning-lighter px-3.5 py-3 text-warning-dark">
        <RiInformationLine aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <div className="space-y-0.5">
          <Typography as="p" variant="labelSmall">
            {text("SIMASTER reminder")}
          </Typography>
          <Typography as="p" variant="caption">
            {text(
              "This document is a personal working draft, not an official registration record. Confirm course offerings, class schedules, prerequisites, and your SKS limit directly in SIMASTER before finalizing KRS.",
            )}
          </Typography>
        </div>
      </div>

      <PlannedSummarySection credits={credits} historyStatusById={historyStatusById} />
      <AdvisoryChecks credits={credits} limitCheck={limitCheck} prerequisites={prerequisites} />
      <HistorySummarySection draft={draft} courseById={courseById} />

      <footer className="border-t border-stroke-soft-200 pt-3">
        <Typography as="p" variant="caption" color="muted">
          {text("Prepared locally in the browser without personal identifiers or grades.")}
        </Typography>
      </footer>
    </article>
  );
}
