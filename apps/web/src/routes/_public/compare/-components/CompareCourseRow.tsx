import type { CourseCategory, CurriculumCourse, PlacementSection } from "@g13/domain/curricula";
import { Link } from "@tanstack/react-router";
import { RiArrowRightLine, RiErrorWarningLine } from "@remixicon/react";
import { courseTitle } from "@g13/i18n";
import { categoryAppearance } from "@/curriculum/category-appearance";
import { useLocale } from "@/useLocale";
import { Badge } from "@/ui/badge";
import { LinkButton } from "@/ui/link-button";
import { Typography } from "@/ui/typography";
import type {
  ComparisonEntry,
  MatchedComparisonEntry,
  MatchIssue,
  PrerequisiteDiff,
  PrerequisiteSnapshot,
} from "../-shared/compare-curricula";
import {
  ambiguousReasonLabel,
  changeFieldAppearance,
  matchMethodLabel,
  statusAppearance,
  timingAppearance,
} from "./compare-appearance";

const sectionLabelKey: Record<PlacementSection, string> = {
  core: "Core",
  interest: "Interest",
  elective: "Elective",
};

function uniqueCredits(course: CurriculumCourse): string {
  const values = [
    ...new Set(
      course.placements
        .map((placement) => placement.credits)
        .filter((value): value is number => value !== null),
    ),
  ].sort((a, b) => a - b);
  return values.length ? values.join(" / ") : "—";
}

function uniqueSemesters(course: CurriculumCourse): string {
  const values = [
    ...new Set(
      course.placements.map((placement) => placement.semesterLabel.trim()).filter(Boolean),
    ),
  ].sort((left, right) => {
    const leftNum = /^\d+$/.test(left) ? Number(left) : Number.POSITIVE_INFINITY;
    const rightNum = /^\d+$/.test(right) ? Number(right) : Number.POSITIVE_INFINITY;
    return leftNum !== rightNum ? leftNum - rightNum : left.localeCompare(right, "id");
  });
  return values.join(" / ");
}

function uniqueCategories(course: CurriculumCourse): CourseCategory[] {
  return [...new Set(course.placements.map((placement) => placement.label))];
}

function uniqueSections(course: CurriculumCourse): PlacementSection[] {
  return [...new Set(course.placements.map((placement) => placement.section))];
}

function CategoryBadges({ categories }: { categories: readonly CourseCategory[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {categories.map((category) => {
        const appearance = categoryAppearance[category];
        return (
          <Badge.Root key={category} variant={appearance.tone} size="medium" shape="tag">
            {appearance.label}
          </Badge.Root>
        );
      })}
    </div>
  );
}

function EditionCourseSnapshot({
  heading,
  editionId,
  course,
  highlightCode,
  highlightTitle,
  highlightCredits,
  highlightSemester,
  highlightCategory,
}: {
  heading: string;
  editionId: string;
  course: CurriculumCourse;
  highlightCode?: boolean;
  highlightTitle?: boolean;
  highlightCredits?: boolean;
  highlightSemester?: boolean;
  highlightCategory?: boolean;
}) {
  const { text, courseName } = useLocale("compare");
  const credits = uniqueCredits(course);
  const semesters = uniqueSemesters(course);
  const categories = uniqueCategories(course);
  const sections = uniqueSections(course);

  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-lg bg-bg-weak-50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Typography as="span" variant="labelSmall" color="muted">
          {heading}
        </Typography>
        <LinkButton.Root asChild size="small" variant="primary">
          <Link to="/" search={{ kurikulum: editionId, mk: course.id }}>
            {text("Open in map")}
          </Link>
        </LinkButton.Root>
      </div>
      <div className="min-w-0 space-y-1">
        <Typography
          as="p"
          variant="code"
          color={highlightCode ? "strong" : "muted"}
          weight={highlightCode ? "semibold" : "inherit"}
          className="m-0 break-words"
        >
          {course.code.trim() || text("No code")}
        </Typography>
        <Typography
          as="p"
          variant="label"
          color="strong"
          weight={highlightTitle ? "semibold" : "inherit"}
          className="m-0 break-words"
        >
          {courseName(course)}
        </Typography>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Typography
          as="span"
          variant="caption"
          color={highlightCredits ? "strong" : "muted"}
          weight={highlightCredits ? "semibold" : "inherit"}
          className="tabular-nums"
        >
          {credits === "—" ? text("Unspecified") : text("{{value}} SKS", { value: credits })}
        </Typography>
        <Typography
          as="span"
          variant="caption"
          color={highlightSemester ? "strong" : "muted"}
          weight={highlightSemester ? "semibold" : "inherit"}
        >
          {semesters ? text("Sem. {{value}}", { value: semesters }) : text("Unspecified")}
        </Typography>
      </div>
      <div
        className={
          highlightCategory ? "rounded-md ring-1 ring-inset ring-feature-light p-1.5" : undefined
        }
      >
        <CategoryBadges categories={categories} />
        {sections.length > 0 && highlightCategory && (
          <Typography as="p" variant="caption" color="muted" className="mb-0 mt-1">
            {text("Section:")}{" "}
            {sections.map((section) => text(sectionLabelKey[section])).join(", ")}
          </Typography>
        )}
      </div>
    </div>
  );
}

function PrerequisiteItemLabel({ item }: { item: PrerequisiteSnapshot }) {
  const { text, language } = useLocale("compare");
  const timing = timingAppearance[item.timing];
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <Typography as="span" variant="caption" color="strong">
        {courseTitle(item, language)}
      </Typography>
      {item.code && (
        <Typography as="span" variant="code" color="muted">
          ({item.code})
        </Typography>
      )}
      <Badge.Root variant={timing.tone} size="small">
        {text(timing.label)}
      </Badge.Root>
    </span>
  );
}

function PrerequisiteDiffBlock({ diff }: { diff: PrerequisiteDiff }) {
  const { text, language } = useLocale("compare");
  return (
    <div className="space-y-2 border-t border-stroke-soft-200 pt-3">
      <Typography as="h4" variant="labelSmall" color="muted" className="m-0">
        {text("Prerequisites")}
      </Typography>
      <ul className="m-0 list-none space-y-1.5 p-0">
        {diff.removed.map((item) => (
          <li key={`rm-${item.id}`} className="flex flex-wrap items-center gap-2">
            <Badge.Root variant="error" size="small">
              {text("Removed prerequisite")}
            </Badge.Root>
            <PrerequisiteItemLabel item={item} />
          </li>
        ))}
        {diff.added.map((item) => (
          <li key={`add-${item.id}`} className="flex flex-wrap items-center gap-2">
            <Badge.Root variant="success" size="small">
              {text("Added prerequisite")}
            </Badge.Root>
            <PrerequisiteItemLabel item={item} />
          </li>
        ))}
        {diff.timingChanged.map(({ previous, next }) => (
          <li key={`tm-${next.id}`} className="flex flex-wrap items-center gap-2">
            <Badge.Root variant="information" size="small">
              {text("Timing changed")}
            </Badge.Root>
            <Typography as="span" variant="caption" color="strong">
              {courseTitle(next, language)}
            </Typography>
            <span className="inline-flex items-center gap-1">
              <Badge.Root variant={timingAppearance[previous.timing].tone} size="small">
                {text(timingAppearance[previous.timing].label)}
              </Badge.Root>
              <RiArrowRightLine aria-hidden="true" className="size-3 text-text-sub-600" />
              <Badge.Root variant={timingAppearance[next.timing].tone} size="small">
                {text(timingAppearance[next.timing].label)}
              </Badge.Root>
            </span>
          </li>
        ))}
        {diff.rawRemoved.map((note) => (
          <li key={`raw-rm-${note}`} className="flex flex-wrap items-center gap-2">
            <Badge.Root variant="error" size="small">
              {text("Removed note")}
            </Badge.Root>
            <Typography as="span" variant="caption" color="muted">
              {note}
            </Typography>
          </li>
        ))}
        {diff.rawAdded.map((note) => (
          <li key={`raw-add-${note}`} className="flex flex-wrap items-center gap-2">
            <Badge.Root variant="success" size="small">
              {text("Added note")}
            </Badge.Root>
            <Typography as="span" variant="caption" color="muted">
              {note}
            </Typography>
          </li>
        ))}
      </ul>
    </div>
  );
}

function MatchIssueNote({ matchIssue }: { matchIssue: MatchIssue | null }) {
  const { text, language } = useLocale("compare");
  if (!matchIssue) return null;
  return (
    <div className="flex flex-wrap items-start gap-2 rounded-lg bg-warning-lighter p-2.5 text-warning-dark ring-1 ring-inset ring-warning-light">
      <RiErrorWarningLine aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1 space-y-1">
        <Typography as="p" variant="labelSmall" className="m-0">
          {text(ambiguousReasonLabel[matchIssue.reason])}
        </Typography>
        <Typography as="p" variant="caption" className="m-0 break-words">
          {text("Possible counterpart:")}{" "}
          {matchIssue.candidates
            .map((candidate) =>
              candidate.code
                ? `${candidate.code} — ${courseTitle(candidate, language)}`
                : courseTitle(candidate, language),
            )
            .join("; ")}
        </Typography>
      </div>
    </div>
  );
}

function MatchedEntryCard({
  entry,
  previousEditionId,
  nextEditionId,
  previousEditionLabel,
  nextEditionLabel,
}: {
  entry: MatchedComparisonEntry;
  previousEditionId: string;
  nextEditionId: string;
  previousEditionLabel: string;
  nextEditionLabel: string;
}) {
  const { text, courseName } = useLocale("compare");
  const status = statusAppearance[entry.status];
  const isChanged = entry.status === "changed";

  return (
    <article className="space-y-3 rounded-xl bg-bg-white-0 p-4 ring-1 ring-inset ring-stroke-soft-200">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <Typography as="h3" variant="subtitle2" color="strong" className="m-0 break-words">
            {courseName(entry.next)}
          </Typography>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge.Root variant={status.tone} size="medium">
              {text(status.label)}
            </Badge.Root>
            <Badge.Root variant="lighter" size="medium">
              {text(matchMethodLabel[entry.matchMethod])}
            </Badge.Root>
            {entry.changedFields.map((field) => (
              <Badge.Root key={field} variant={changeFieldAppearance[field].tone} size="medium">
                {text(changeFieldAppearance[field].label)}
              </Badge.Root>
            ))}
          </div>
        </div>
      </div>
      {entry.equivalenceNote && (
        <Typography as="p" variant="caption" color="muted" className="m-0">
          {entry.equivalenceNote}
        </Typography>
      )}
      {isChanged ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <EditionCourseSnapshot
            heading={previousEditionLabel}
            editionId={previousEditionId}
            course={entry.previous}
            highlightCode={entry.diff.code !== null}
            highlightTitle={entry.diff.title !== null || entry.diff.englishTitle !== null}
            highlightCredits={entry.diff.credits !== null}
            highlightSemester={entry.diff.semester !== null}
            highlightCategory={entry.diff.category !== null}
          />
          <EditionCourseSnapshot
            heading={nextEditionLabel}
            editionId={nextEditionId}
            course={entry.next}
            highlightCode={entry.diff.code !== null}
            highlightTitle={entry.diff.title !== null || entry.diff.englishTitle !== null}
            highlightCredits={entry.diff.credits !== null}
            highlightSemester={entry.diff.semester !== null}
            highlightCategory={entry.diff.category !== null}
          />
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 text-text-sub-600">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Typography as="span" variant="code" color="muted">
              {entry.next.code.trim() || text("No code")}
            </Typography>
            <Typography as="span" variant="caption" color="muted" className="tabular-nums">
              {uniqueCredits(entry.next) === "—"
                ? text("Unspecified")
                : text("{{value}} SKS", { value: uniqueCredits(entry.next) })}
            </Typography>
            <Typography as="span" variant="caption" color="muted">
              {uniqueSemesters(entry.next)
                ? text("Sem. {{value}}", { value: uniqueSemesters(entry.next) })
                : text("Unspecified")}
            </Typography>
            <CategoryBadges categories={uniqueCategories(entry.next)} />
          </div>
          <LinkButton.Root asChild size="small" variant="primary">
            <Link to="/" search={{ kurikulum: nextEditionId, mk: entry.next.id }}>
              {text("Open in map")}
            </Link>
          </LinkButton.Root>
        </div>
      )}
      {entry.diff.prerequisites && <PrerequisiteDiffBlock diff={entry.diff.prerequisites} />}
    </article>
  );
}

export function CompareCourseRow({
  entry,
  previousEditionId,
  nextEditionId,
  previousEditionLabel,
  nextEditionLabel,
}: {
  entry: ComparisonEntry;
  previousEditionId: string;
  nextEditionId: string;
  previousEditionLabel: string;
  nextEditionLabel: string;
}) {
  const { text, courseName } = useLocale("compare");

  if (entry.status === "changed" || entry.status === "unchanged") {
    return (
      <MatchedEntryCard
        entry={entry}
        previousEditionId={previousEditionId}
        nextEditionId={nextEditionId}
        previousEditionLabel={previousEditionLabel}
        nextEditionLabel={nextEditionLabel}
      />
    );
  }

  const course = entry.status === "added" ? entry.next : entry.previous;
  const editionId = entry.status === "added" ? nextEditionId : previousEditionId;
  const status = statusAppearance[entry.status];
  const credits = uniqueCredits(course);
  const semesters = uniqueSemesters(course);
  const categories = uniqueCategories(course);

  return (
    <article className="space-y-3 rounded-xl bg-bg-white-0 p-4 ring-1 ring-inset ring-stroke-soft-200">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Typography as="span" variant="code" color="muted">
              {course.code.trim() || text("No code")}
            </Typography>
            <Typography as="h3" variant="subtitle2" color="strong" className="m-0 break-words">
              {courseName(course)}
            </Typography>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge.Root variant={status.tone} size="medium">
              {text(status.label)}
            </Badge.Root>
            {entry.isUnlinked && (
              <Badge.Root variant="warning" size="medium">
                {text("Not linked to catalog")}
              </Badge.Root>
            )}
            {entry.matchIssue && (
              <Badge.Root variant="warning" size="medium">
                {text(ambiguousReasonLabel[entry.matchIssue.reason])}
              </Badge.Root>
            )}
          </div>
        </div>
        <LinkButton.Root asChild size="small" variant="primary">
          <Link to="/" search={{ kurikulum: editionId, mk: course.id }}>
            {text("Open in map")}
          </Link>
        </LinkButton.Root>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Typography as="span" variant="caption" color="muted" className="tabular-nums">
          {credits === "—" ? text("Unspecified") : text("{{value}} SKS", { value: credits })}
        </Typography>
        <Typography as="span" variant="caption" color="muted">
          {semesters ? text("Sem. {{value}}", { value: semesters }) : text("Unspecified")}
        </Typography>
        <CategoryBadges categories={categories} />
      </div>
      <MatchIssueNote matchIssue={entry.matchIssue} />
    </article>
  );
}
