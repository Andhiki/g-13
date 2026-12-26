import { useLocale } from "@/useLocale";
import { CopyCourseButton } from "@/courses/CopyCourseButton";
import { Typography } from "@/ui/typography";
import { useId } from "react";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Table } from "@/ui/table";
import { categoryAppearance } from "@/curriculum/category-appearance";
import { courseLabels, semesterLabel } from "@/courses/course-utils";
import type { CourseSection } from "../shared/list-groups";

function describeCourseRow(
  course: CourseSection["courses"][number],
  sectionKind: CourseSection["kind"],
  text: ReturnType<typeof useLocale>["text"],
) {
  const semesterLabels = new Set(course.placements.map((placement) => placement.semesterLabel));
  const showSemesters =
    sectionKind === "electives" ||
    semesterLabels.size > 1 ||
    course.placements.some(
      (placement) =>
        placement.semesterLabel && placement.semesterLabel !== String(placement.semester),
    );
  const groupNames = new Set(
    course.placements
      .filter((placement) => placement.groupKind === "interest" || placement.groupKind === "other")
      .map((placement) => placement.group)
      .filter(Boolean),
  );
  const creditValues = new Set(
    course.placements
      .map((placement) => placement.credits)
      .filter((value): value is number => value !== null),
  );
  return {
    showSemesters,
    groups: [...groupNames].map((group) => text(group)).join(" · "),
    credits: [...creditValues].sort((left, right) => left - right).join(" / "),
  };
}

function CourseCategoryBadges({ course }: { course: CourseSection["courses"][number] }) {
  const { text } = useLocale();
  return courseLabels(course).map((label) => (
    <Badge.Root key={label} variant={categoryAppearance[label].tone} size="medium" shape="tag">
      {text(label)}
    </Badge.Root>
  ));
}

function CourseTableRow({
  course,
  sectionKind,
  selected,
  onSelect,
}: {
  course: CourseSection["courses"][number];
  sectionKind: CourseSection["kind"];
  selected: boolean;
  onSelect: () => void;
}) {
  const { text, courseName } = useLocale();
  const { showSemesters, groups, credits } = describeCourseRow(course, sectionKind, text);
  return (
    <Table.Row
      className="cursor-[var(--interactive-cursor)] max-[640px]:border-b max-[640px]:border-stroke-soft-200"
      onClick={(event) => {
        if (event.target instanceof Element && event.target.closest("button")) return;
        onSelect();
      }}
    >
      <Table.Cell className="h-10 max-[640px]:hidden">
        <div className="flex items-center gap-1 whitespace-nowrap">
          {course.code && <CopyCourseButton value={course.code} label={text("course code")} />}
          <Typography as="span" variant="caption" color="muted">
            {course.code || "—"}
          </Typography>
        </div>
      </Table.Cell>
      <Table.Cell className="h-10">
        <Button.Root
          variant="link"
          size="small"
          className="min-h-9 w-full justify-start whitespace-normal text-left"
          aria-label={text("Open details for {{v0}}", { v0: courseName(course) })}
          aria-pressed={selected}
          onClick={onSelect}
        >
          <Typography as="span" variant="label" color="strong">
            {courseName(course)}
          </Typography>
        </Button.Root>
        <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 min-[640px]:hidden">
          {course.code && (
            <div className="inline-flex items-center gap-1">
              <CopyCourseButton value={course.code} label={text("course code")} />
              <Typography as="span" variant="code" color="muted">
                {course.code}
              </Typography>
            </div>
          )}
          <CourseCategoryBadges course={course} />
          {groups && (
            <Typography as="span" variant="caption" color="muted">
              {groups}
            </Typography>
          )}
        </div>
        {showSemesters && (
          <Typography as="span" variant="caption" color="muted" className="mb-1 block">
            {semesterLabel(course, text)}
          </Typography>
        )}
      </Table.Cell>
      <Table.Cell className="h-10 max-[640px]:hidden">
        <div className="flex flex-wrap gap-1">
          <CourseCategoryBadges course={course} />
        </div>
        {groups && (
          <Typography as="span" variant="caption" color="muted" className="mb-1 mt-1 block">
            {groups}
          </Typography>
        )}
      </Table.Cell>
      <Table.Cell className="h-10 whitespace-nowrap text-right max-[640px]:align-top max-[640px]:pt-3">
        <Typography as="span" variant="paragraph" color="muted" className="tabular-nums">
          {credits || "—"}
          <span className="min-[640px]:hidden">
            {" "}
            {text(credits === "1" ? "Credit" : "Credits")}
          </span>
        </Typography>
      </Table.Cell>
    </Table.Row>
  );
}

export function CourseTable({
  section,
  selectedId,
  select,
}: {
  section: CourseSection;
  selectedId: string | null;
  select: (id: string) => void;
}) {
  const { text } = useLocale();
  const headingId = useId();

  return (
    <section
      id={section.id}
      data-semester={section.kind === "semester" ? section.id.replace("semester-", "") : undefined}
      aria-labelledby={headingId}
    >
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <Typography as="h2" variant="subtitle2" color="strong" id={headingId} className="m-0">
          {text(section.title)}
        </Typography>
        <Typography as="span" variant="caption" color="muted">
          {text("courseCount", { count: section.courses.length })}
        </Typography>
      </div>
      <Table.Root aria-labelledby={headingId}>
        <Table.Header>
          <Table.Row>
            <Table.Head scope="col" className="w-36 max-[640px]:hidden">
              {text("Code")}
            </Table.Head>
            <Table.Head scope="col">{text("Courses")}</Table.Head>
            <Table.Head scope="col" className="w-60 max-[640px]:hidden">
              {text("Category")}
            </Table.Head>
            <Table.Head scope="col" className="w-16 text-right">
              {text("Credits")}
            </Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {section.courses.map((course) => (
            <CourseTableRow
              key={course.id}
              course={course}
              sectionKind={section.kind}
              selected={selectedId === course.id}
              onSelect={() => select(course.id)}
            />
          ))}
        </Table.Body>
      </Table.Root>
    </section>
  );
}
