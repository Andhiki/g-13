import { RoadmapProgress } from "./RoadmapProgress";
import { RoadmapShare } from "./RoadmapShare";
import { useLocale } from "@/useLocale";
import { Typography } from "@/ui/typography";
import { useState } from "react";
import { Link, useHydrated, useLocation } from "@tanstack/react-router";
import { RiArrowLeftLine, RiFilter3Line } from "@remixicon/react";
import { Overlay } from "@/graph/Overlay";
import { SemesterFilter } from "@/graph/SemesterFilter";
import { semesterShortcuts } from "@/graph/graph-builder";
import { RoadmapFilters } from "./RoadmapFilters";
import { RoadmapNotes } from "./RoadmapNotes";
import { buttonVariants } from "@/ui/button";
import { CourseDetails } from "@/courses/CourseDetails";
import { useCourseTrail } from "@/courses/course-trail";
import { Route } from "@/routes/_public/roadmap";
import { passedCredits } from "../-shared/progress";
import { getRoadmap } from "../-shared/roadmap-cache";
import { RoadmapGraph } from "./RoadmapGraph";
import { useKeyboardShortcuts } from "@/ui/shortcuts";
import { ElectiveReplacement } from "./ElectiveReplacement";
import { replaceElective } from "../-shared/replacements";
import type { PlanningInput } from "../-shared/planning-input";
import type { RoadmapSearch, UpdateRoadmap } from "../-shared/search";

const kinds = {
  required: "Wajib",
  interest: "Required specialization",
  elective: "Recommended elective",
  internship: "Optional internship",
} as const;

export function RoadmapResult({
  answers,
  input,
  update,
  restart,
}: {
  restart: () => void;
  answers: RoadmapSearch;
  input: PlanningInput;
  update: UpdateRoadmap;
}) {
  const { text, courseName } = useLocale("roadmap");
  const plan = getRoadmap(input);
  const passed = input.progress ? passedCredits(plan, input.progress.semester) : 0;
  const [navigation, setNavigation] = useState<{ semester: number } | null>(null);
  const [visibleSemesters, setVisibleSemesters] = useState<number[]>([]);
  const reportSemesters = (next: number[]) => {
    setVisibleSemesters((previous) => (previous.join(",") === next.join(",") ? previous : next));
  };
  const historyCourse = useLocation({ select: (location) => location.state.roadmapCourse });
  // The server renders without history state, so a reload opens the course after hydration.
  const selectedId = (useHydrated() && historyCourse) || null;
  const navigate = Route.useNavigate();
  const trail = useCourseTrail();
  const choose = (id: string) => {
    if (id === selectedId) return;
    const { replace, state } = trail.open(selectedId !== null);
    // Runs from a course's click handler, not during render.
    // react-doctor-disable-next-line react-doctor/tanstack-start-no-navigate-in-render
    void navigate({
      search: answers,
      replace,
      resetScroll: false,
      state: { ...state, roadmapCourse: id },
    });
  };
  const closeCourse = () => {
    if (selectedId === null || trail.close()) return;
    void navigate({ search: answers, replace: true, resetScroll: false });
  };
  const lastSemester = Math.max(
    1,
    ...plan.courses.map((x) => x.semester),
    ...plan.activities.map((x) => x.semester),
  );
  const navigateToSemester = (semester: number) => {
    if (semester > lastSemester) return;
    closeCourse();
    setNavigation({ semester });
  };
  useKeyboardShortcuts(semesterShortcuts(lastSemester, navigateToSemester));
  const selected = plan.courses.find((x) => x.course.id === selectedId);
  const curriculumData = input.edition.curriculum;
  const repeated = selected && input.progress?.changed[selected.course.id] === "taken";
  const waiting = repeated
    ? plan.courses.filter(
        (item) =>
          !item.passed &&
          plan.relations.some(
            (link) => link.source === selected.course.id && link.target === item.course.id,
          ),
      )
    : [];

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
            search={{ kurikulum: curriculumData.id }}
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
                setNavigation(semester > 1 ? { semester } : null);
              }}
            />
            <RoadmapShare selection={JSON.stringify(answers)} />
          </div>
        }
        viewControl={<RoadmapNotes plan={plan} target={answers.lulus} />}
      >
        <RoadmapFilters
          answers={answers}
          update={(next) => update(next, { course: selectedId ?? undefined })}
          restart={restart}
        />
      </Overlay>
      <main className="fixed inset-x-0 bottom-0 top-[var(--app-header-height)] overflow-hidden">
        <RoadmapGraph
          plan={plan}
          target={answers.lulus}
          current={input.progress?.semester}
          summary={text("roadmapSummary", {
            curriculum: curriculumData.id,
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
          close={closeCourse}
          onReset={() => {
            closeCourse();
            setNavigation(null);
          }}
          navigation={navigation}
          onVisibleSemesters={reportSemesters}
        />
      </main>
      <CourseDetails
        modal={false}
        course={selected?.course ?? curriculumData.all.find((x) => x.id === selectedId) ?? null}
        data={curriculumData}
        relations={input.edition.relations}
        select={choose}
        close={closeCourse}
        footer={
          selected && (
            <div className="space-y-3">
              <Typography as="p" variant="paragraph" className="m-0">
                {text(kinds[selected.kind])}{" "}
                {selected.passed
                  ? text("· Passed")
                  : `${text(repeated ? "· Repeat in semester" : "· Planned semester")} ${selected.semester}`}
              </Typography>
              {repeated && (
                <Typography as="p" variant="paragraph" color="muted" className="m-0">
                  {waiting.length
                    ? text("Still need you to pass this first: {{v0}}.", {
                        v0: waiting.map((item) => courseName(item.course)).join(", "),
                      })
                    : text("No later course in this roadmap waits for you to pass it.")}{" "}
                  {text("Confirm with your program.")}
                </Typography>
              )}
              {selected.kind === "elective" && !selected.passed && (
                <ElectiveReplacement
                  key={selected.course.id}
                  item={selected}
                  plan={plan}
                  input={input}
                  replace={(id) => {
                    const ganti = replaceElective(answers.ganti, selected, id);
                    update({ ...answers, ganti }, { course: id });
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
