import type { Curriculum, CurriculumCourse, Syllabus } from "@g13/domain/curricula";
import { useQuery } from "@tanstack/react-query";
import { courseSyllabusQuery } from "@/curriculum/queries";
import { uncoveredPrerequisiteText } from "./prerequisite-text";
import { useLocale } from "../useLocale";
import { Typography } from "../ui/typography";
import { useMemo } from "react";
import { RiArrowRightLine, RiArrowRightUpLine } from "@remixicon/react";
import { Badge } from "../ui/badge";
import { Drawer } from "../ui/drawer";
import { syllabusPoints } from "./syllabus-format";
import * as Accordion from "../ui/accordion";
import { courseLabels, creditsFor, semesterLabel } from "./course-utils";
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
  labels: string[];
}) {
  const { text, courseName } = useLocale();
  return (
    <Drawer.Header className="shrink-0 items-start gap-4 p-4 pt-0 pr-20 sm:p-5 sm:pr-24">
      <div className="min-w-0 flex-1">
        <Typography as="p" variant="caption" color="muted" className="m-0">
          {course.code || text("Elective courses")}
        </Typography>
        <div className="mt-2 flex items-center gap-3">
          {credit !== null && (
            <span
              role="img"
              aria-label={text("{{v0}} credits", { v0: credit })}
              className="flex size-[34px] shrink-0 items-center justify-center rounded-full border border-stroke-sub-300 text-text-strong-950"
            >
              <Typography as="span" variant="label" className="font-display" aria-hidden="true">
                {credit}
              </Typography>
            </span>
          )}
          <Drawer.Title asChild>
            <Typography as="h2" variant="subtitle1" color="strong" className="m-0 min-w-0">
              {courseName(course)}
            </Typography>
          </Drawer.Title>
        </div>
        <div className="mt-3 flex flex-wrap gap-2" aria-label={text("Course categories")}>
          {labels.map((label) => (
            <Badge.Root variant="light" size="medium" shape="tag" key={label}>
              {text(label)}
            </Badge.Root>
          ))}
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
    <ul className="-mx-2 divide-y divide-stroke-soft-200">
      {courses.map((item) => (
        <li key={item.id}>
          <ButtonPrimitive
            className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-2 py-3 text-left text-text-strong-950 transition-colors hover:bg-bg-weak-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-base"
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

function CourseSyllabusAccordion({ data, course }: { data: Curriculum; course: CurriculumCourse }) {
  const { text } = useLocale();
  return (
    <div className="mt-2">
      <Accordion.Root
        key={`${data.id}-${course.id}`}
        type="single"
        collapsible
        defaultValue="syllabus"
      >
        <Accordion.Item value="syllabus">
          <Accordion.Header className="m-0 text-label-sm text-text-strong-950">
            <Accordion.Trigger>
              <Typography as="span" variant="subtitle1">
                {text("Syllabus")}
              </Typography>
              <Accordion.Arrow aria-hidden="true" />
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Content>
            <CourseSyllabus key={`${data.id}-${course.id}`} data={data} course={course} />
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
          <div className="mb-6">
            {credit === null && (
              <Typography as="p" variant="caption" color="muted" className="mt-2">
                {text("Credits not specified")}
              </Typography>
            )}
            <SemesterIndicator label={semesterLabel(course, text)} />
          </div>
          <CourseSyllabusAccordion data={data} course={course} />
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
    </>
  );
}

function CourseSyllabus({ data, course }: { data: Curriculum; course: CurriculumCourse }) {
  const { text } = useLocale();
  const query = useQuery(courseSyllabusQuery(data.id, course.id));
  if (query.isPending) return null;
  if (query.isError)
    return (
      <Typography as="p" variant="paragraph" role="alert">
        {text("Could not load the syllabus. Close and reopen the course to try again.")}
      </Typography>
    );
  const syllabus = query.data;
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
