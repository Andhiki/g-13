import type { CurriculumCourse } from "@g13/domain/curricula";

export function isCore(course: CurriculumCourse) {
  return course.placements.some((placement) => placement.section === "core");
}

function coreSemesters(course: CurriculumCourse) {
  return [
    ...new Set(
      course.placements
        .filter((placement) => placement.section === "core")
        .map((placement) => placement.semester)
        .filter((value): value is number => value !== null),
    ),
  ].sort((a, b) => a - b);
}

export function assignedCoreSemester(course: CurriculumCourse) {
  return coreSemesters(course)[0] ?? null;
}

export function creditsFor(course: CurriculumCourse) {
  return course.placements.find((placement) => placement.credits !== null)?.credits ?? null;
}

export function courseLabels(course: CurriculumCourse) {
  return [...new Set(course.placements.map((placement) => placement.label).filter(Boolean))];
}

/** Every numbered semester the course is placed in, in order. */
export function placementSemesters(course: CurriculumCourse) {
  return [
    ...new Set(
      course.placements
        .map((placement) => placement.semester)
        .filter((value): value is number => value !== null),
    ),
  ].sort((a, b) => a - b);
}

export function semesterLabel(
  course: CurriculumCourse,
  text: (key: string, values?: Record<string, unknown>) => string = (key) => key,
) {
  const terms = [
    ...new Set(course.placements.map((placement) => placement.semesterLabel).filter(Boolean)),
  ];
  return terms.length
    ? "Semester " + terms.map((term) => text(term)).join(" / ")
    : text("Semester unspecified");
}

export function requirementText(course: CurriculumCourse) {
  return [
    ...new Set(
      course.placements
        .map((placement) => placement.prerequisiteRaw)
        .filter((item) => item && item !== "-"),
    ),
  ];
}

export function sourceLocation(
  course: CurriculumCourse,
  text: (key: string) => string = (key) => key,
) {
  const locations = new Set<string>();
  for (const placement of course.placements) {
    if (placement.printedPage && placement.pdfPage) {
      locations.add(
        text("Printed p.") +
          " " +
          placement.printedPage +
          " · " +
          text("PDF p.") +
          " " +
          placement.pdfPage,
      );
    } else if (placement.printedPage) {
      locations.add(text("Printed p.") + " " + placement.printedPage);
    } else if (placement.pdfPage) {
      locations.add(text("PDF p.") + " " + placement.pdfPage);
    }
  }
  return [...locations];
}

export function matches(course: CurriculumCourse, query: string) {
  const text = [
    course.title,
    course.englishTitle,
    course.code,
    ...course.placements.map((item) => item.group),
    ...course.placements.map((item) => item.prerequisiteRaw),
  ]
    .join(" ")
    .toLocaleLowerCase("id");
  return text.includes(query.trim().toLocaleLowerCase("id"));
}
