import { useState } from "react";
import { RiAddLine, RiCheckLine, RiHistoryLine } from "@remixicon/react";
import type { CurriculumCourse, CurriculumEdition } from "@g13/domain/curricula";
import { creditsFor, semesterLabel } from "@/courses/course-utils";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Dropdown } from "@/ui/dropdown";
import { SearchField } from "@/ui/search-field";
import { Typography } from "@/ui/typography";
import { useLocale } from "@/useLocale";
import { historyStatusAppearance } from "../-shared/appearance";
import { searchPickableCourses } from "../-shared/courses";
import { historyStatuses } from "../-shared/draft";
import type { HistoryStatus } from "../-shared/draft";
import { StatusBadge } from "./PraKrsBadge";

const MAX_VISIBLE_COURSES = 40;

function CoursePickerRow({
  course,
  inPlan,
  historyStatus,
  onAddToPlan,
  onAddToHistory,
}: {
  course: CurriculumCourse;
  inPlan: boolean;
  historyStatus: HistoryStatus | undefined;
  onAddToPlan: (courseId: string) => void;
  onAddToHistory: (courseId: string, status: HistoryStatus) => void;
}) {
  const { text, courseName } = useLocale("praKrs");
  const credits = creditsFor(course);
  const title = courseName(course);

  return (
    <li className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Typography as="span" variant="label" color="strong" className="min-w-0 break-words">
            {title}
          </Typography>
          {course.code && (
            <Typography as="span" variant="caption" color="muted" className="tabular-nums">
              {course.code}
            </Typography>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Typography as="span" variant="caption" color="muted">
            {text("Recommended: {{placement}}", { placement: semesterLabel(course, text) })}
          </Typography>
          {credits === null ? (
            <Badge.Root variant="light" size="medium">
              {text("Unknown SKS")}
            </Badge.Root>
          ) : (
            <Badge.Root variant="lighter" size="medium">
              <span className="tabular-nums">{text("{{count}} SKS", { count: credits })}</span>
            </Badge.Root>
          )}
          {historyStatus && <StatusBadge appearance={historyStatusAppearance[historyStatus]} />}
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <Button.Root
          variant={inPlan ? "neutral" : "primary"}
          mode={inPlan ? "lighter" : "stroke"}
          size="xsmall"
          disabled={inPlan}
          onClick={() => onAddToPlan(course.id)}
        >
          {inPlan ? (
            <RiCheckLine aria-hidden="true" className="size-3.5" />
          ) : (
            <RiAddLine aria-hidden="true" className="size-3.5" />
          )}
          {inPlan ? text("In plan") : text("Add to plan")}
        </Button.Root>

        {historyStatus ? (
          <Button.Root variant="neutral" mode="lighter" size="xsmall" disabled>
            <RiCheckLine aria-hidden="true" className="size-3.5" />
            {text("In history")}
          </Button.Root>
        ) : (
          <Dropdown.Root>
            <Dropdown.Trigger asChild>
              <Button.Root variant="neutral" mode="stroke" size="xsmall">
                <RiHistoryLine aria-hidden="true" className="size-3.5" />
                {text("Add to history")}
              </Button.Root>
            </Dropdown.Trigger>
            <Dropdown.Content align="end">
              {historyStatuses.map((status) => (
                <Dropdown.Item key={status} onSelect={() => onAddToHistory(course.id, status)}>
                  <StatusBadge appearance={historyStatusAppearance[status]} />
                </Dropdown.Item>
              ))}
            </Dropdown.Content>
          </Dropdown.Root>
        )}
      </div>
    </li>
  );
}

export function CoursePicker({
  edition,
  plannedIds,
  historyStatusById,
  onAddToPlan,
  onAddToHistory,
}: {
  edition: CurriculumEdition;
  plannedIds: ReadonlySet<string>;
  historyStatusById: ReadonlyMap<string, HistoryStatus>;
  onAddToPlan: (courseId: string) => void;
  onAddToHistory: (courseId: string, status: HistoryStatus) => void;
}) {
  const { text } = useLocale("praKrs");
  const [query, setQuery] = useState("");
  const matches = searchPickableCourses(edition, query);
  const visible = matches.slice(0, MAX_VISIBLE_COURSES);

  return (
    <section className="rounded-2xl border border-stroke-soft-200 bg-bg-white-0">
      <div className="space-y-3 border-b border-stroke-soft-200 p-4 sm:p-5">
        <div className="space-y-1">
          <Typography as="h2" variant="subtitle1" color="strong">
            {text("Add courses")}
          </Typography>
          <Typography as="p" variant="caption" color="muted">
            {text(
              "Catalog placement is only a recommendation, so every course stays selectable regardless of term.",
            )}{" "}
            {text("Generic placeholder slots are excluded from this picker.")}
          </Typography>
        </div>
        <SearchField
          value={query}
          onValueChange={setQuery}
          label={text("Search courses")}
          placeholder={text("Search by code or name")}
          clearLabel={text("Clear search")}
        />
        {matches.length > MAX_VISIBLE_COURSES && (
          <Typography as="p" variant="caption" color="muted" role="status">
            {text("Showing {{shown}} of {{total}} courses. Type to narrow results.", {
              shown: visible.length,
              total: matches.length,
            })}
          </Typography>
        )}
      </div>

      {visible.length === 0 ? (
        <div className="px-5 py-6" role="status">
          <Typography as="p" variant="paragraph" color="muted">
            {text("No matching courses.")}
          </Typography>
        </div>
      ) : (
        <ul className="max-h-96 divide-y divide-stroke-soft-200 overflow-y-auto overscroll-contain">
          {visible.map((course) => (
            <CoursePickerRow
              key={course.id}
              course={course}
              inPlan={plannedIds.has(course.id)}
              historyStatus={historyStatusById.get(course.id)}
              onAddToPlan={onAddToPlan}
              onAddToHistory={onAddToHistory}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
