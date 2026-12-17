import type { CourseCategory, Curriculum, CurriculumCourse, Syllabus } from "@g13/domain/curricula";
import { useQuery } from "@tanstack/react-query";
import { categoryAppearance } from "@/curriculum/category-appearance";
import { courseDetailsQuery } from "@/curriculum/queries";
import type { CourseLecturer } from "@/curriculum/queries";
import { uncoveredPrerequisiteText } from "./prerequisite-text";
import { useLocale } from "../useLocale";
import { Typography } from "../ui/typography";
import { useMemo, useState } from "react";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ui-sdk/react/collapsible";
import {
  RiArrowDownSLine,
  RiArrowRightLine,
  RiArrowRightUpLine,
  RiStarFill,
} from "@remixicon/react";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Drawer } from "../ui/drawer";
import { Skeleton } from "../ui/skeleton";
import { syllabusPoints } from "./syllabus-format";
import * as Accordion from "../ui/accordion";
import { courseLabels, creditsFor, placementSemesters, semesterLabel } from "./course-utils";
import { LecturerReviewsDialog } from "./LecturerReviewsDialog";
import { SemesterIndicator } from "./SemesterIndicator";

import type { CourseDetailsProps } from "./CourseDetails";
import { Button as ButtonPrimitive } from "@ui-sdk/react/button";

function CoursePanelHeader({
  course,
  credit,
  labels,
}: {
  course: CurriculumCourse;
  credit: number | null;
  labels: CourseCategory[];
}) {
  const { text, courseName } = useLocale();
  const codeText = course.code || text("Elective courses");
  return (
    <Drawer.Header className="shrink-0 items-start gap-4 p-4 pt-0 pr-20 sm:p-5 sm:pr-24">
      <div className="min-w-0 flex-1">
        <Typography as="p" variant="caption" color="muted" className="m-0 tabular-nums">
          {credit !== null ? `${codeText} · ${text("{{v0}} credits", { v0: credit })}` : codeText}
        </Typography>
        <Drawer.Title asChild>
          <Typography as="h2" variant="subtitle1" color="strong" className="m-0 mt-1.5 min-w-0">
            {courseName(course)}
          </Typography>
        </Drawer.Title>
        <div className="mt-2.5 flex flex-wrap gap-2" aria-label={text("Course categories")}>
          {labels.map((label) => {
            const { tone } = categoryAppearance[label];
            return (
              <Badge.Root variant={tone} size="medium" shape="tag" key={label}>
                {text(label)}
              </Badge.Root>
            );
          })}
        </div>
      </div>
    </Drawer.Header>
  );
}

function RelatedCourseList({
  courses,
  select,
}: {
  courses: readonly CurriculumCourse[];
  select: (id: string) => void;
}) {
  const { text, courseName } = useLocale();
  return (
    <ul className="divide-y divide-stroke-soft-200">
      {courses.map((item) => (
        <li key={item.id}>
          <ButtonPrimitive
            className="-mx-2 flex min-h-11 w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-lg px-2 py-3 text-left text-text-strong-950 transition-colors hover:bg-bg-weak-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-base"
            onClick={() => select(item.id)}
            aria-label={text("Open details ") + courseName(item)}
          >
            <Typography as="span" className="min-w-0">
              {courseName(item)}
            </Typography>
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
  const hasRating = lecturer.reviewCount > 0 && lecturer.overallAverage !== null;
  const ratingLabel = text("Overall rating: {{rating}}", {
    rating:
      lecturer.overallAverage === null
        ? text("Not rated")
        : `${lecturer.overallAverage.toFixed(1)}/5`,
  });
  const reviewCountLabel =
    lecturer.reviewCount === 0
      ? text("No reviews yet")
      : text(lecturer.reviewCount === 1 ? "{{count}} review" : "{{count}} reviews", {
          count: lecturer.reviewCount,
        });

  return (
    <li>
      <ButtonPrimitive
        type="button"
        onClick={() => onSelect(lecturer)}
        className="-mx-2 flex min-h-11 w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-left text-text-strong-950 transition-colors hover:bg-bg-weak-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-base"
      >
        <Typography as="span" className="min-w-0 flex-1 truncate">
          {lecturer.name}
        </Typography>
        <span className="sr-only">
          {hasRating ? `, ${ratingLabel}, ${reviewCountLabel}` : `, ${reviewCountLabel}`}
        </span>
        <span className="flex shrink-0 items-center gap-2" aria-hidden="true">
          {hasRating && lecturer.overallAverage !== null ? (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <RiStarFill className="size-3.5 shrink-0 text-primary-base" />
              <Typography as="span" variant="caption" color="strong">
                {lecturer.overallAverage.toFixed(1)}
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
    <section className="mt-4 border-t border-stroke-soft-200 pt-2">
      <Typography as="h3" variant="subtitle2" color="strong" className="m-0 py-3">
        {text("Lecturers")}
      </Typography>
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
    </section>
  );
}

function CourseSyllabusAccordion({
  data,
  course,
  syllabus,
  isPending,
  isError,
}: {
  data: Curriculum;
  course: CurriculumCourse;
  syllabus: Syllabus | null | undefined;
  isPending: boolean;
  isError: boolean;
}) {
  const { text } = useLocale();
  return (
    <div className="mt-4 border-t border-stroke-soft-200 pt-2">
      <Accordion.Root
        key={`${data.id}-${course.id}`}
        type="single"
        collapsible
        defaultValue="syllabus"
      >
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
              syllabus={syllabus}
              isPending={isPending}
              isError={isError}
            />
          </Accordion.Content>
        </Accordion.Item>
      </Accordion.Root>
    </div>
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
  const byId = useMemo(() => new Map(data.all.map((item) => [item.id, item])), [data]);
  const prereqs = relations
    .filter((item) => item.target === course.id)
    .map((item) => byId.get(item.source))
    .filter((item): item is CurriculumCourse => Boolean(item));
  const next = relations
    .filter((item) => item.source === course.id)
    .map((item) => byId.get(item.target))
    .filter((item): item is CurriculumCourse => Boolean(item));
  const labels = courseLabels(course);
  const requirements = uncoveredPrerequisiteText(
    course,
    data.all,
    new Set(prereqs.map((item) => item.id)),
  );
  const credit = creditsFor(course);
  return (
    <>
      <CoursePanelHeader course={course} credit={credit} labels={labels} />
      <Drawer.Description asChild>
        <Typography as="p" variant="caption" className="sr-only">
          {text("Academic information for")} {courseName(course)}.
        </Typography>
      </Drawer.Description>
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
          <CourseLecturersSection
            key={`${data.id}-${course.id}`}
            lecturers={lecturers}
            onSelectLecturer={setSelectedLecturer}
          />
          <CourseSyllabusAccordion
            data={data}
            course={course}
            syllabus={detailsQuery.data?.syllabus}
            isPending={detailsQuery.isPending}
            isError={detailsQuery.isError}
          />
          {(prereqs.length > 0 || requirements.length > 0) && (
            <section className="mt-4 border-t border-stroke-soft-200 pt-2">
              <Typography as="h3" variant="subtitle2" color="strong" className="m-0 py-3">
                {text("Prerequisites")}
              </Typography>
              {prereqs.length > 0 && <RelatedCourseList courses={prereqs} select={select} />}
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
            </section>
          )}
          {next.length > 0 && (
            <section className="mt-4 border-t border-stroke-soft-200 pt-2">
              <Typography as="h3" variant="subtitle2" color="strong" className="m-0 py-3">
                {text("Prerequisite for")}
              </Typography>
              <RelatedCourseList courses={next} select={select} />
            </section>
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

function CourseSyllabus({
  data,
  syllabus,
  isPending,
  isError,
}: {
  data: Curriculum;
  syllabus: Syllabus | null | undefined;
  isPending: boolean;
  isError: boolean;
}) {
  const { text } = useLocale();
  if (isPending) return <SyllabusSkeleton />;
  if (isError)
    return (
      <Typography as="p" variant="paragraph" role="alert">
        {text("Could not load the syllabus. Close and reopen the course to try again.")}
      </Typography>
    );
  const versions = syllabus ? [syllabus, ...(syllabus.alternatives ?? [])] : [];
  return (
    <>
      {syllabus ? (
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
      ) : (
        <Typography as="p" variant="paragraph">
          {text("The syllabus is not available in curriculum")} {data.id}.
        </Typography>
      )}
    </>
  );
}

function SyllabusSkeleton() {
  const { text } = useLocale();
  return (
    <div role="status" aria-label={text("Loading syllabus…")} className="mt-3 pb-1">
      <Skeleton className="mb-5 h-3 w-3/5" />
      <div className="space-y-3 pl-5">
        <Skeleton className="h-4 w-2/5" />
        <Skeleton className="h-4 w-3/5" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    </div>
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
