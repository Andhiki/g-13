import { NextSemester } from "./NextSemester";
import { RoadmapProgress } from "./RoadmapProgress";
import { RoadmapShare } from "./RoadmapShare";
import { useLocale } from "@/useLocale";
import { useState } from "react";
import { Link, useHydrated, useLocation } from "@tanstack/react-router";
import { RiArrowLeftLine, RiFilter3Line } from "@remixicon/react";
import { Overlay } from "@/graph/Overlay";
import { SemesterFilter } from "@/graph/SemesterFilter";
import { semesterShortcuts } from "@/graph/graph-builder";
import { RoadmapFilters } from "./RoadmapFilters";
import { RoadmapNotes } from "./RoadmapNotes";
import { RoadmapPlayback, usePlayback } from "./RoadmapPlayback";
import { buttonVariants } from "@/ui/button";
import { CourseDetails } from "@/courses/CourseDetails";
import { useCourseTrail } from "@/courses/course-trail";
import { Route } from "@/routes/_public/roadmap";
import { passedCredits } from "../-shared/progress";
import { getRoadmap } from "../-shared/roadmap-cache";
import { lastPlanningSemester } from "../-shared/schedule";
import { RoadmapGraph } from "./RoadmapGraph";
import { useKeyboardShortcuts } from "@/ui/shortcuts";
import { RoadmapCourseNotes } from "./RoadmapCourseNotes";
import { RoadmapList } from "./RoadmapList";
import { ViewSwitch } from "@/graph/ViewSwitch";
import { courseLayout } from "@/courses/layout";
import { replaceElective } from "../-shared/replacements";
import type { Roadmap } from "../-shared/planner";
import type { PlanningInput } from "../-shared/planning-input";
import type { RoadmapSearch, UpdateRoadmap } from "../-shared/search";

function useRoadmapSummary({
  plan,
  answers,
  input,
}: {
  plan: Roadmap;
  answers: RoadmapSearch;
  input: PlanningInput;
}) {
  const { text } = useLocale("roadmap");
  const passed = input.progress ? passedCredits(plan, input.progress.semester) : 0;
  return text("roadmapSummary", {
    curriculum: input.edition.curriculum.id,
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
  );
}

/** The course open on the roadmap, kept in history so Back closes it. */
function useOpenCourse(answers: RoadmapSearch) {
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
  return { selectedId, choose, closeCourse };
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
  update: UpdateRoadmap;
}) {
  const { text } = useLocale("roadmap");
  const plan = getRoadmap(input);
  const summary = useRoadmapSummary({ plan, answers, input });
  const view = answers.tampilan === "daftar" ? "list" : "map";
  // A saved or shared map opens where the student is, not at semesters they already passed. The
  // list keeps the page's own scroll position, which Back restores.
  const [navigation, setNavigation] = useState<{ semester: number } | null>(
    view === "map" && input.progress ? { semester: input.progress.semester } : null,
  );
  const [visibleSemesters, setVisibleSemesters] = useState<number[]>([]);
  const reportSemesters = (next: number[]) => {
    setVisibleSemesters((previous) => (previous.join(",") === next.join(",") ? previous : next));
  };
  const navigate = Route.useNavigate();
  const { selectedId, choose, closeCourse } = useOpenCourse(answers);
  const [detailsHeight, setDetailsHeight] = useState(courseLayout.sheetHeights[0]);
  const lastSemester = Math.max(
    1,
    ...plan.courses.map((x) => x.semester),
    ...plan.activities.map((x) => x.semester),
  );
  const playable = view === "map" && selectedId === null;
  const playback = usePlayback({ playable, lastSemester, navigate: setNavigation });
  const navigateToSemester = (semester: number) => {
    if (semester > lastSemester) return;
    playback.stop();
    closeCourse();
    setNavigation({ semester });
  };
  const selected = plan.courses.find((x) => x.course.id === selectedId);
  const data = input.edition.curriculum;
  const toggleView = () => {
    // Only the view changes, so someone's shared plan still isn't saved as the visitor's own.
    void navigate({
      search: { ...answers, tampilan: view === "map" ? "daftar" : undefined },
      replace: true,
      resetScroll: false,
      state: true,
    });
  };
  useKeyboardShortcuts({
    ...semesterShortcuts(lastSemester, navigateToSemester),
    v: { run: toggleView, description: "Switch view" },
    ...(playable ? { p: { run: playback.toggle, description: "Play my degree" } } : null),
    ...(playback.playing === null ? null : { escape: playback.stop }),
  });

  return (
    <div
      className={
        view === "map"
          ? "h-[calc(100dvh-var(--app-header-height))] w-full overflow-hidden bg-bg-weak-25 text-text-strong-950"
          : "min-h-[calc(100dvh-var(--app-header-height))] w-full bg-bg-white-0 text-text-strong-950"
      }
    >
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
        leading={<ViewSwitch view={view} onToggle={toggleView} />}
        primary={
          <div className="flex justify-end gap-2 max-[440px]:gap-1.5">
            <RoadmapProgress
              input={input}
              answers={answers}
              update={update}
              onSaved={(semester) => {
                setNavigation(semester > 1 ? { semester } : null);
              }}
            />
            {input.progress && input.progress.semester < lastPlanningSemester && (
              <NextSemester
                input={input}
                answers={answers}
                update={(next) => update(next, { course: selectedId ?? undefined })}
              />
            )}
            <RoadmapShare selection={JSON.stringify(answers)} plan={plan} input={input} />
          </div>
        }
        viewControl={
          <div className="flex gap-2">
            <RoadmapPlayback plan={plan} playable={playable} {...playback} />
            <RoadmapNotes plan={plan} input={input} target={answers.lulus} />
          </div>
        }
      >
        <RoadmapFilters
          answers={answers}
          update={(next) => update(next, { course: selectedId ?? undefined })}
          restart={restart}
        />
      </Overlay>
      <main
        aria-label={text("Personal Roadmap")}
        style={{
          "--course-sheet-height": `${detailsHeight}dvh`,
          "--course-details-width": `${courseLayout.detailsWidth}px`,
        }}
      >
        <div
          aria-hidden={view !== "map"}
          inert={view !== "map"}
          data-faded={playback.faded}
          className="fixed inset-x-0 bottom-0 top-[var(--app-header-height)] overflow-hidden"
          style={{ opacity: view === "map" ? 1 : 0 }}
        >
          <RoadmapGraph
            active={view === "map"}
            plan={plan}
            target={answers.lulus}
            current={input.progress?.semester}
            summary={summary}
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
        </div>
        {view === "list" && (
          <RoadmapList
            plan={plan}
            target={answers.lulus}
            current={input.progress?.semester}
            summary={summary}
            selectedId={selectedId}
            choose={choose}
            navigation={navigation}
            onVisibleSemesters={reportSemesters}
          />
        )}
      </main>
      <CourseDetails
        onHeightChange={setDetailsHeight}
        modal={false}
        course={selected?.course ?? data.all.find((course) => course.id === selectedId) ?? null}
        data={data}
        relations={input.edition.relations}
        select={choose}
        close={closeCourse}
        footer={
          selected && (
            <RoadmapCourseNotes
              item={selected}
              plan={plan}
              input={input}
              replace={(id) => {
                update(
                  { ...answers, ganti: replaceElective(answers.ganti, selected, id) },
                  { course: id },
                );
              }}
            />
          )
        }
      />
    </div>
  );
}
