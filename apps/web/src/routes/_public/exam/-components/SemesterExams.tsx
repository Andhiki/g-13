import type { ComponentType, ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { normalizeCourseName } from "@/courses/short-names";
import { useCurriculumCatalog } from "@/curriculum/queries";
import { findExamCourses } from "@/exam/exam-match";
import { Button } from "@/ui/button";
import { DeferredContent } from "@/ui/deferred-content";
import { EmptyState } from "@/ui/empty-state";
import { Skeleton } from "@/ui/skeleton";
import { Typography } from "@/ui/typography";
import { useLocale } from "@/useLocale";
import { parseStoredRoadmap, readStoredRoadmap } from "../../roadmap/-client/roadmap-storage";
import { planningInput } from "../../roadmap/-shared/planning-input";
import { getRoadmap } from "../../roadmap/-shared/roadmap-cache";
import type { RoadmapSearch } from "../../roadmap/-shared/search";

type FolderRow = ComponentType<{
  entry: { id: string; name: string; location: [courseId: string] };
  folderName?: string;
}>;

function RoadmapSection({ children }: { children: ReactNode }) {
  const { text } = useLocale("exam");
  return (
    <section aria-labelledby="exam-roadmap-heading">
      <div className="border-b border-stroke-soft-200 bg-bg-weak-50 px-3 py-2">
        <Typography as="h2" variant="label" className="m-0" id="exam-roadmap-heading">
          <Link
            to="/roadmap"
            search={{ lulus: 8, semesterPaparan: 6 }}
            className="underline underline-offset-4"
          >
            {text("From your roadmap")}
          </Link>
        </Typography>
      </div>
      {children}
    </section>
  );
}

function LoadingRows() {
  const { text } = useLocale("exam");
  return (
    <div role="status" aria-label={text("Loading courses")}>
      {Array.from({ length: 10 }, (_, index) => (
        <div
          key={index}
          className="flex items-center gap-3 border-b border-stroke-soft-200 px-3 py-3"
        >
          <Skeleton className="size-5 shrink-0" />
          <Skeleton className="h-4 w-48" />
        </div>
      ))}
    </div>
  );
}

function SemesterFolders({ answers, Row }: { answers: RoadmapSearch; Row: FolderRow }) {
  const { text, courseName } = useLocale("exam");
  const catalog = useCurriculumCatalog();
  const input = planningInput(answers, catalog);
  const courses = input ? getRoadmap(input).courses : [];
  const rows = courses
    .filter(
      ({ course, semester }) =>
        semester === answers.semester || answers.selesai?.[course.id] === "taken",
    )
    .flatMap(({ course }) => findExamCourses(course).map((folder) => ({ course, folder })));
  return (
    <RoadmapSection>
      {rows.length === 0 && (
        <EmptyState.Root align="center" role="status" className="py-16 sm:py-16">
          <EmptyState.Title>{text("No exam papers for this semester.")}</EmptyState.Title>
        </EmptyState.Root>
      )}
      {rows.map(({ course, folder }) => {
        const titles = new Set([course.title, course.englishTitle].map(normalizeCourseName));
        const sameName = [folder.name, text(folder.name)].some((name) =>
          titles.has(normalizeCourseName(name)),
        );
        return (
          <Row
            key={`${course.id}:${folder.id}`}
            entry={{ id: folder.id, name: courseName(course), location: [folder.id] }}
            folderName={sameName ? undefined : folder.name}
          />
        );
      })}
    </RoadmapSection>
  );
}

/** The saved roadmap once its quiz is finished and the student's semester is set. */
function savedSemesterPlan() {
  const answers = parseStoredRoadmap(readStoredRoadmap());
  return answers?.hasil && answers.semester ? { ...answers, semester: answers.semester } : null;
}

/** Shows only the student's semester in the archive list. */
export function SemesterToggle({ pressed, onToggle }: { pressed: boolean; onToggle: () => void }) {
  const { text } = useLocale("exam");
  const plan = savedSemesterPlan();
  if (!plan) return null;
  return (
    <Button.Root
      variant="neutral"
      mode={pressed ? "ghost" : "stroke"}
      active={pressed}
      aria-pressed={pressed}
      className="shrink-0 sm:pointer-fine:h-9"
      onClick={onToggle}
    >
      <span className="sm:hidden">{text("Sem {{v0}}", { v0: plan.semester })}</span>
      <span className="max-sm:hidden">{text("Semester {{v0}}", { v0: plan.semester })}</span>
    </Button.Root>
  );
}

/**
 * The archive folders of the courses a saved roadmap has in the student's current semester.
 * `Row` is passed in: importing it here would split the page's own scripts for everyone.
 */
export function SemesterExams({ Row }: { Row: FolderRow }) {
  const answers = savedSemesterPlan();
  if (!answers) return null;
  return (
    <DeferredContent
      fallback={
        <RoadmapSection>
          <LoadingRows />
        </RoadmapSection>
      }
    >
      <SemesterFolders answers={answers} Row={Row} />
    </DeferredContent>
  );
}
