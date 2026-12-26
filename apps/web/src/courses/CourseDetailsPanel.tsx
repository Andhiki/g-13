import type {
  Curriculum,
  CurriculumCourse,
  PrerequisiteTiming,
  Syllabus,
} from "@g13/domain/curricula";
import { useQuery } from "@tanstack/react-query";
import { courseDetailsQuery } from "@/curriculum/queries";
import type { CourseLecturer } from "@/curriculum/queries";
import { uncoveredPrerequisiteText } from "./prerequisite-text";
import { useLocale } from "../useLocale";
import { Typography } from "../ui/typography";
import { useState } from "react";
import type { ReactNode } from "react";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ui-sdk/react/collapsible";
import { Link } from "@tanstack/react-router";
import { findExamCourses } from "@/exam/exam-match";
import {
  RiArrowDownSLine,
  RiArrowRightLine,
  RiArrowRightUpLine,
  RiFileTextLine,
  RiStarFill,
} from "@remixicon/react";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Drawer } from "../ui/drawer";
import { Skeleton } from "../ui/skeleton";
import { Accordion } from "../ui/accordion";
import {
  creditsFor,
  formatLecturerRatingSummary,
  placementSemesters,
  semesterLabel,
  syllabusPoints,
} from "./course-utils";
import { LecturerReviewsDialog } from "./LecturerReviewsDialog";
import { SemesterIndicator } from "./SemesterIndicator";
import type { CourseDetailsProps } from "./CourseDetails";
import { Button as ButtonPrimitive } from "@ui-sdk/react/button";

type RelatedCourse = { course: CurriculumCourse; timing: PrerequisiteTiming };

const rowButtonClass =
  "-mx-2 flex min-h-11 w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-lg px-2 text-left text-text-strong-950 transition-colors hover:bg-bg-weak-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-base";

function DetailsSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-4 border-t border-stroke-soft-200 pt-2">
      <Typography as="h3" variant="subtitle2" color="strong" className="m-0 py-3">
        {title}
      </Typography>
      {children}
    </section>
  );
}

/** Lists linked courses. Only a pair that may share a semester gets a badge; the rest go in order. */
function RelatedCourseList({
  related,
  select,
}: {
  related: readonly RelatedCourse[];
  select: (id: string) => void;
}) {
  const { text, courseName } = useLocale();
  return (
    <ul className="divide-y divide-stroke-soft-200">
      {related.map(({ course: item, timing }) => (
        <li key={item.id}>
          <ButtonPrimitive
            className={`${rowButtonClass} py-3`}
            onClick={() => select(item.id)}
            aria-label={[
              text("Open details ") + courseName(item),
              ...(timing === "concurrent" ? [text("Can be taken together")] : []),
            ].join(", ")}
          >
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
              <Typography as="span" className="min-w-0">
                {courseName(item)}
              </Typography>
              {timing === "concurrent" && (
                <Badge.Root variant="highlighted" size="medium">
                  {text("Can be taken together")}
                </Badge.Root>
              )}
            </span>
            <RiArrowRightLine className="size-4 shrink-0 text-text-sub-600" aria-hidden="true" />
          </ButtonPrimitive>
        </li>
      ))}
    </ul>
  );
}

const INITIAL_VISIBLE_LECTURERS = 3;

function CourseLecturerRow({
  lecturer,
  onSelect,
}: {
  lecturer: CourseLecturer;
  onSelect: (lecturer: CourseLecturer) => void;
}) {
  const { text } = useLocale();
  const { average, ratingLabel, reviewCountLabel } = formatLecturerRatingSummary(lecturer, text, {
    emptyLabel: "No reviews for this course",
  });

  return (
    <li>
      <ButtonPrimitive
        type="button"
        onClick={() => onSelect(lecturer)}
        className={`${rowButtonClass} py-2.5`}
      >
        <Typography as="span" className="min-w-0 flex-1 truncate">
          {lecturer.name}
        </Typography>
        <span className="sr-only">
          {average !== null ? `, ${ratingLabel}, ${reviewCountLabel}` : `, ${reviewCountLabel}`}
        </span>
        <span className="flex shrink-0 items-center gap-2" aria-hidden="true">
          {average !== null ? (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <RiStarFill className="size-3.5 shrink-0 text-primary-base" />
              <Typography as="span" variant="caption" color="strong">
                {average.toFixed(1)}
              </Typography>
              <Typography as="span" variant="caption" color="muted">
                ({lecturer.reviewCount})
              </Typography>
            </span>
          ) : (
            <Typography as="span" variant="caption" color="muted">
              —
            </Typography>
          )}
          <RiArrowRightLine className="size-4 shrink-0 text-text-sub-600" />
        </span>
      </ButtonPrimitive>
    </li>
  );
}

function CourseLecturersSection({
  lecturers,
  onSelectLecturer,
}: {
  lecturers: readonly CourseLecturer[];
  onSelectLecturer: (lecturer: CourseLecturer) => void;
}) {
  const { text } = useLocale();
  if (lecturers.length === 0) return null;
  // Never collapse to hide a single row; the toggle itself takes as much height.
  const collapsible = lecturers.length > INITIAL_VISIBLE_LECTURERS + 1;
  const shownLecturers = collapsible ? lecturers.slice(0, INITIAL_VISIBLE_LECTURERS) : lecturers;
  const hiddenLecturers = collapsible ? lecturers.slice(INITIAL_VISIBLE_LECTURERS) : [];

  return (
    <DetailsSection title={text("Lecturers")}>
      <Collapsible>
        <ul className="divide-y divide-stroke-soft-200">
          {shownLecturers.map((lecturer) => (
            <CourseLecturerRow key={lecturer.id} lecturer={lecturer} onSelect={onSelectLecturer} />
          ))}
        </ul>
        {collapsible && (
          <>
            <CollapsiblePanel
              render={<ul />}
              // -mx-2 px-2 widens the clip box so row hover backgrounds, which bleed 8px past the list, are not cut off.
              className="-mx-2 h-(--collapsible-panel-height) divide-y divide-stroke-soft-200 overflow-hidden px-2 transition-[height] duration-200 ease-out *:first:border-t *:first:border-stroke-soft-200 data-starting-style:h-0 data-ending-style:h-0 motion-reduce:transition-none"
            >
              {hiddenLecturers.map((lecturer) => (
                <CourseLecturerRow
                  key={lecturer.id}
                  lecturer={lecturer}
                  onSelect={onSelectLecturer}
                />
              ))}
            </CollapsiblePanel>
            <div className="mt-1 -ml-2">
              <CollapsibleTrigger
                render={(props, { open }) => (
                  <Button.Root {...props} size="xsmall" variant="neutral" mode="ghost">
                    {open
                      ? text("Show less")
                      : text("{{count}} more", { count: hiddenLecturers.length })}
                    <RiArrowDownSLine
                      className={`size-4 transition-transform ${open ? "rotate-180" : ""}`}
                      aria-hidden="true"
                    />
                  </Button.Root>
                )}
              />
            </div>
          </>
        )}
      </Collapsible>
    </DetailsSection>
  );
}

function CourseExamArchiveSection({ course }: { course: CurriculumCourse }) {
  const { text } = useLocale();
  const folders = findExamCourses(course);
  if (folders.length === 0) return null;

  return (
    <DetailsSection title={text("Exam archive")}>
      {folders.map((folder) => (
        <Link
          key={folder.id}
          to="/exam"
          search={{ course: folder.id }}
          className={`${rowButtonClass} py-3`}
        >
          <span className="flex min-w-0 flex-1 items-center gap-2.5">
            <RiFileTextLine className="size-4 shrink-0 text-text-sub-600" aria-hidden="true" />
            {/* The archive names a folder after the course as it was called back then. */}
            <Typography as="span" className="min-w-0">
              {folders.length > 1 ? folder.name : text("Browse past exam papers")}
            </Typography>
          </span>
          <RiArrowRightLine className="size-4 shrink-0 text-text-sub-600" aria-hidden="true" />
        </Link>
      ))}
    </DetailsSection>
  );
}

export function CourseDetailsPanel({
  course,
  data,
  relations,
  select,
  footer,
}: Pick<CourseDetailsProps, "data" | "relations" | "select" | "footer"> & {
  course: CurriculumCourse;
}) {
  const { text, courseName } = useLocale();
  const [selectedLecturer, setSelectedLecturer] = useState<CourseLecturer | null>(null);
  const detailsQuery = useQuery(courseDetailsQuery(data.id, course.id));
  const lecturers = detailsQuery.data?.lecturers ?? [];
  const byId = new Map(data.all.map((item) => [item.id, item]));
  const relate = (id: CurriculumCourse["id"], timing: PrerequisiteTiming): RelatedCourse[] => {
    const related = byId.get(id);
    return related ? [{ course: related, timing }] : [];
  };
  const prereqs = relations
    .filter((item) => item.target === course.id)
    .flatMap((item) => relate(item.source, item.timing));
  const next = relations
    .filter((item) => item.source === course.id)
    .flatMap((item) => relate(item.target, item.timing));
  const requirements = uncoveredPrerequisiteText(
    course,
    data.all,
    new Set(prereqs.map((item) => item.course.id)),
  );
  const credit = creditsFor(course);
  const courseKey = `${data.id}-${course.id}`;

  return (
    <>
      <Drawer.Body className="min-h-0 overflow-y-auto">
        <div className="px-4 pb-4 pt-0 sm:px-5 sm:pb-5">
          <div>
            {credit === null && (
              <Typography as="p" variant="caption" color="muted" className="mb-2 mt-0">
                {text("Credits not specified")}
              </Typography>
            )}
            <SemesterIndicator
              label={semesterLabel(course, text)}
              semesters={placementSemesters(course)}
            />
          </div>
          <div className="mt-4 border-t border-stroke-soft-200 pt-2">
            <Accordion.Root key={courseKey} collapsible defaultValue={["syllabus"]}>
              <Accordion.Item value="syllabus">
                <Accordion.Header className="m-0 text-label-sm text-text-strong-950">
                  <Accordion.Trigger>
                    <Typography as="span" variant="subtitle2">
                      {text("Syllabus")}
                    </Typography>
                    <Accordion.Arrow aria-hidden="true" />
                  </Accordion.Trigger>
                </Accordion.Header>
                <Accordion.Content>
                  <CourseSyllabus
                    data={data}
                    syllabus={detailsQuery.data?.syllabus}
                    isPending={detailsQuery.isPending}
                    isError={detailsQuery.isError}
                    isRetrying={detailsQuery.isFetching}
                    onRetry={() => void detailsQuery.refetch()}
                  />
                </Accordion.Content>
              </Accordion.Item>
            </Accordion.Root>
          </div>
          {/* Below the syllabus: few courses have lecturers, and they load after the drawer opens. */}
          <CourseLecturersSection
            key={courseKey}
            lecturers={lecturers}
            onSelectLecturer={setSelectedLecturer}
          />
          <CourseExamArchiveSection course={course} />
          {(prereqs.length > 0 || requirements.length > 0) && (
            <DetailsSection title={text("Prerequisites")}>
              {prereqs.length > 0 && <RelatedCourseList related={prereqs} select={select} />}
              {requirements.map((item) => (
                <Typography
                  as="p"
                  variant="paragraph"
                  color="muted"
                  key={item}
                  className="mb-0 mt-2"
                >
                  {text(item)}
                </Typography>
              ))}
            </DetailsSection>
          )}
          {next.length > 0 && (
            <DetailsSection title={text("Prerequisite for")}>
              <RelatedCourseList related={next} select={select} />
            </DetailsSection>
          )}
        </div>
      </Drawer.Body>
      {footer && <div className="shrink-0 border-t border-stroke-soft-200 p-4">{footer}</div>}
      <LecturerReviewsDialog
        lecturer={selectedLecturer}
        courseId={detailsQuery.data?.courseId ?? null}
        courseTitle={courseName(course)}
        onClose={() => setSelectedLecturer(null)}
      />
    </>
  );
}

const SKELETON_LINES = [
  { id: "line-1", width: "w-2/5" },
  { id: "line-2", width: "w-3/5" },
  { id: "line-3", width: "w-1/2" },
  { id: "line-4", width: "w-2/3" },
  { id: "line-5", width: "w-1/3" },
  { id: "line-6", width: "w-1/2" },
] as const;

function CourseSyllabus({
  data,
  syllabus,
  isPending,
  isError,
  isRetrying,
  onRetry,
}: {
  data: Curriculum;
  syllabus: Syllabus | null | undefined;
  isPending: boolean;
  isError: boolean;
  isRetrying: boolean;
  onRetry: () => void;
}) {
  const { text } = useLocale();
  if (isPending) {
    return (
      <div role="status" aria-label={text("Loading syllabus…")} className="mt-3 pb-1">
        <Skeleton className="mb-5 h-3 w-3/5" />
        <div className="space-y-3 pl-5">
          {SKELETON_LINES.map(({ id, width }) => (
            <Skeleton key={id} className={`h-4 ${width}`} />
          ))}
        </div>
      </div>
    );
  }
  if (isError) {
    return (
      <div className="flex flex-col items-start gap-3 pb-1">
        <Typography as="p" variant="paragraph" role="alert" className="m-0">
          {text("Could not load the syllabus.")}
        </Typography>
        <Button.Root
          variant="neutral"
          mode="stroke"
          size="small"
          disabled={isRetrying}
          onClick={onRetry}
        >
          {text("Retry loading syllabus")}
        </Button.Root>
      </div>
    );
  }
  if (!syllabus) {
    return (
      <Typography as="p" variant="paragraph">
        {text("The syllabus is not available in curriculum")} {data.id}.
      </Typography>
    );
  }
  const versions = [syllabus, ...(syllabus.alternatives ?? [])];
  return (
    <>
      {versions.length > 1 && (
        <Typography as="p" variant="caption" color="muted" className="mt-3">
          {text("The curriculum document contains")} {versions.length}{" "}
          {text("syllabus versions for this code. Both are shown as recorded in the source.")}
        </Typography>
      )}
      {versions.map((version) => (
        <div key={version.pdfPage}>
          {versions.length > 1 && (
            <Typography as="p" variant="label" className="mt-4">
              {text("Source version — printed page")} {version.printedPage}
            </Typography>
          )}
          <SyllabusContent syllabus={version} sourceTitle={data.sourceTitle} />
        </div>
      ))}
    </>
  );
}

function SyllabusReferences({ references }: { references: readonly string[] }) {
  const { text } = useLocale();
  if (references.length === 0) return null;
  return (
    <>
      <Typography as="h3" variant="subtitle2" color="strong" className="mt-4">
        {text("References")}
      </Typography>
      <ul className="mt-3 list-disc space-y-1 pl-5">
        {[...new Set(references)].map((reference) => (
          <li key={reference} className="pl-1">
            <a
              href={`https://www.google.com/search?q=${encodeURIComponent(reference)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary-base underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-base"
              aria-label={text("{{v0}} (search Google, new tab)", { v0: reference })}
            >
              <Typography as="span" variant="paragraph">
                {reference}
              </Typography>{" "}
              <RiArrowRightUpLine
                className="inline-block size-3.5 align-text-bottom"
                aria-hidden="true"
              />
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}

function SyllabusContent({ syllabus, sourceTitle }: { syllabus: Syllabus; sourceTitle: string }) {
  const { text } = useLocale();
  const topics = syllabusPoints(syllabus.syllabus);
  return (
    <>
      <Typography as="p" variant="caption" color="muted" className="mb-4 mt-3">
        {text("sourceText")}
      </Typography>
      {syllabus.description && (
        <>
          <Typography as="h3" variant="subtitle2" color="strong" className="mt-3">
            {text("Learning objectives")}
          </Typography>
          <Typography as="p" variant="paragraph" className="mt-2" lang="id">
            {syllabus.description}
          </Typography>
        </>
      )}
      {topics.length > 1 ? (
        <ul aria-label={text("Topics")} lang="id" className="list-disc space-y-1 pl-5">
          {[...new Set(topics)].map((topic) => (
            <li key={topic}>
              <Typography as="span" variant="paragraph">
                {topic}
              </Typography>
            </li>
          ))}
        </ul>
      ) : (
        <Typography as="p" variant="paragraph">
          {syllabus.syllabus}
        </Typography>
      )}
      <SyllabusReferences references={syllabus.references} />
      <Typography as="p" variant="caption" className="mt-4 ">
        {text("Source:")} {sourceTitle}
        {text(", printed page")} {syllabus.printedPage} {text("(PDF page")} {syllabus.pdfPage}
        ).
      </Typography>
    </>
  );
}
