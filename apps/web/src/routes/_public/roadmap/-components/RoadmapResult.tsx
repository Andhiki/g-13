import { NextSemester } from "./NextSemester";
import { RoadmapProgress } from "./RoadmapProgress";
import { RoadmapShare } from "./RoadmapShare";
import { useLocale } from "@/useLocale";
import { Typography } from "@/ui/typography";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { RiArrowLeftLine, RiFilter3Line } from "@remixicon/react";
import { Overlay } from "@/graph/Overlay";
import { SemesterFilter } from "@/graph/SemesterFilter";
import { semesterShortcuts } from "@/graph/graph-builder";
import { RoadmapFilters } from "./RoadmapFilters";
import { RoadmapNotes } from "./RoadmapNotes";
import { buttonVariants } from "@/ui/button";
import { CourseDetails } from "@/courses/CourseDetails";
import { passedCredits } from "../-shared/progress";
import { getRoadmap } from "../-shared/roadmap-cache";
import { lastPlanningSemester } from "../-shared/schedule";
import { RoadmapGraph } from "./RoadmapGraph";
import { useKeyboardShortcuts } from "@/ui/shortcuts";
import { ElectiveReplacement } from "./ElectiveReplacement";
import { replaceElective } from "../-shared/replacements";
import type { PlannedCourse, Roadmap } from "../-shared/planner";
import type { PlanningInput } from "../-shared/planning-input";
import type { RoadmapSearch } from "../-shared/search";

const kinds = {
  required: "Wajib",
  interest: "Required specialization",
  elective: "Recommended elective",
  internship: "Optional internship",
} as const;

/** When a planned course is taken, and for a repeat, what waits for the student to pass it. */
function PlannedCourseNote({
  item,
  plan,
  progress,
}: {
  item: PlannedCourse;
  plan: Roadmap;
  progress: PlanningInput["progress"];
}) {
  const { text, courseName } = useLocale("roadmap");
  const { id } = item.course;
  const repeated = progress?.changed[id] === "taken";
  const waiting = plan.courses.filter(
    ({ course, passed }) =>
      !passed && plan.relations.some((link) => link.source === id && link.target === course.id),
  );
  const planned = text(repeated ? "· Repeat in semester" : "· Planned semester");
  return (
    <>
      <Typography as="p" variant="paragraph" className="m-0">
        {text(kinds[item.kind])} {item.passed ? text("· Passed") : `${planned} ${item.semester}`}
      </Typography>
      {repeated && (
        <Typography as="p" variant="paragraph" color="muted" className="m-0">
          {waiting.length
            ? text("Still need you to pass this first: {{v0}}.", {
                v0: waiting.map(({ course }) => courseName(course)).join(", "),
              })
            : text("No later course in this roadmap waits for you to pass it.")}{" "}
          {text("Confirm with your program.")}
        </Typography>
      )}
    </>
  );
}

export function RoadmapResult({
  answers,
  input,
  update,
  restart,
}: {
  restart: () => void;
  answers: RoadmapSearch;
  input: PlanningInput;
  update: (next: RoadmapSearch) => void;
}) {
  const { text } = useLocale("roadmap");
  const plan = getRoadmap(input);
  const passed = input.progress ? passedCredits(plan, input.progress.semester) : 0;
  // A saved or shared plan opens where the student is, not at semesters they already passed.
  const [navigation, setNavigation] = useState<{ semester: number } | null>(
    input.progress && { semester: input.progress.semester },
  );
  const [visibleSemesters, setVisibleSemesters] = useState<number[]>([]);
  const reportSemesters = (next: number[]) => {
    setVisibleSemesters((previous) => (previous.join(",") === next.join(",") ? previous : next));
  };
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const choose = (id: string) => setSelectedId(id);
  const lastSemester = Math.max(
    1,
    ...plan.courses.map((x) => x.semester),
    ...plan.activities.map((x) => x.semester),
  );
  const navigateToSemester = (semester: number) => {
    if (semester > lastSemester) return;
    setSelectedId(null);
    setNavigation({ semester });
  };
  useKeyboardShortcuts(semesterShortcuts(lastSemester, navigateToSemester));
  const selected = plan.courses.find((x) => x.course.id === selectedId);
  const data = input.edition.curriculum;

  return (
    <div className="h-[calc(100dvh-var(--app-header-height))] w-full overflow-hidden bg-bg-weak-25 text-text-strong-950">
      <Overlay
        shortcutDescription="Toggle filters"
        panelCopy={{
          title: text("Roadmap filters"),
          openLabel: text("Open roadmap filters"),
          icon: RiFilter3Line,
          description: text("Compare completion targets and activity timing."),
        }}
        home={
          <Link
            to="/"
            search={{ kurikulum: data.id }}
            className={buttonVariants({
              variant: "neutral",
              mode: "stroke",
              className: "pointer-events-auto max-[650px]:size-10 max-[650px]:p-2.5",
            })}
          >
            <RiArrowLeftLine className="size-5" aria-hidden="true" />
            <span className="max-[650px]:sr-only">{text("Back")}</span>
          </Link>
        }
        navigation={
          <SemesterFilter
            visible={visibleSemesters}
            onNavigate={navigateToSemester}
            lastSemester={lastSemester}
          />
        }
        primary={
          <div className="flex justify-end gap-2">
            <RoadmapProgress
              input={input}
              answers={answers}
              update={update}
              onSaved={(semester) => {
                setSelectedId(null);
                setNavigation(semester > 1 ? { semester } : null);
              }}
            />
            {input.progress && input.progress.semester < lastPlanningSemester && (
              <NextSemester input={input} answers={answers} update={update} />
            )}
            <RoadmapShare selection={JSON.stringify(answers)} />
          </div>
        }
        viewControl={<RoadmapNotes plan={plan} target={answers.lulus} />}
      >
        <RoadmapFilters answers={answers} update={update} restart={restart} />
      </Overlay>
      <main className="fixed inset-x-0 bottom-0 top-[var(--app-header-height)] overflow-hidden">
        <RoadmapGraph
          plan={plan}
          target={answers.lulus}
          current={input.progress?.semester}
          summary={text("roadmapSummary", {
            curriculum: data.id,
            interest: text(
              answers.minat && answers.minat !== "tanpa-minat"
                ? answers.minat.replace(/^Lab /, "")
                : "No specialization",
            ),
            target: answers.lulus,
            activities:
              plan.activities.map((activity) => text(activity.title)).join(", ") ||
              text("No additional activities"),
            review: plan.conflicts.length
              ? text("reviewCount", { count: plan.conflicts.length })
              : text("Review the roadmap notes before registering for courses."),
          }).concat(
            input.progress
              ? ` ${text("You have passed {{v0}} credits, with {{v1}} still planned.", {
                  v0: passed,
                  v1: plan.totalCredits - passed,
                })}`
              : "",
          )}
          selectedId={selectedId}
          choose={choose}
          close={() => setSelectedId(null)}
          onReset={() => {
            setSelectedId(null);
            setNavigation(null);
          }}
          navigation={navigation}
          onVisibleSemesters={reportSemesters}
        />
      </main>
      <CourseDetails
        modal={false}
        course={selected?.course ?? data.all.find((course) => course.id === selectedId) ?? null}
        data={data}
        relations={input.edition.relations}
        select={choose}
        close={() => setSelectedId(null)}
        footer={
          selected && (
            <div className="space-y-3">
              <PlannedCourseNote item={selected} plan={plan} progress={input.progress} />
              {selected.kind === "elective" && !selected.passed && (
                <ElectiveReplacement
                  key={selected.course.id}
                  item={selected}
                  plan={plan}
                  input={input}
                  replace={(id) => {
                    update({ ...answers, ganti: replaceElective(answers.ganti, selected, id) });
                    setSelectedId(id);
                  }}
                />
              )}
            </div>
          )
        }
      />
    </div>
  );
}
