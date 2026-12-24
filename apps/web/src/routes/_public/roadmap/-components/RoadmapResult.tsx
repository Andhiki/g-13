import { RoadmapProgress } from "./RoadmapProgress";
import { RoadmapShare } from "./RoadmapShare";
import { useLocale } from "@/useLocale";
import { Typography } from "@/ui/typography";
import { useState } from "react";
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { RiArrowLeftLine, RiFilter3Line } from "@remixicon/react";
import { Overlay } from "@/graph/Overlay";
import { SemesterFilter } from "@/graph/SemesterFilter";
import { RoadmapFilters } from "./RoadmapFilters";
import { RoadmapNotes } from "./RoadmapNotes";
import { buttonVariants } from "@/ui/button";
import { CourseDetails } from "@/courses/CourseDetails";
import { passedCredits } from "../-shared/progress";
import { getRoadmap } from "../-shared/roadmap-cache";
import type { Roadmap } from "../-shared/planner";
import { RoadmapGraph } from "./RoadmapGraph";
import { useKeyboardShortcuts } from "@/ui/shortcuts";
import { ElectiveReplacement } from "./ElectiveReplacement";
import type { PlanningInput } from "../-shared/planning-input";
import type { RoadmapSearch } from "../-shared/search";

const kinds = {
  required: "Wajib",
  interest: "Required specialization",
  elective: "Recommended elective",
  internship: "Optional internship",
} as const;

function PlannedCourseFooter({
  selected,
  plan,
  input,
  onReplace,
}: {
  selected: Roadmap["courses"][number];
  plan: Roadmap;
  input: PlanningInput;
  onReplace: (originalId: string, id: string) => void;
}) {
  const { text } = useLocale("roadmap");
  return (
    <div className="space-y-3">
      <Typography as="p" variant="paragraph" className="m-0">
        {text(kinds[selected.kind])}{" "}
        {selected.passed ? text("· Passed") : `${text("· Planned semester")} ${selected.semester}`}
      </Typography>
      {selected.kind === "elective" && !selected.passed && (
        <ElectiveReplacement
          key={selected.course.id}
          item={selected}
          plan={plan}
          input={input}
          replace={onReplace}
        />
      )}
    </div>
  );
}

function RoadmapOverlay({
  kurikulum,
  plan,
  answers,
  visibleSemesters,
  lastSemester,
  onNavigate,
  update,
  restart,
  actions,
}: {
  kurikulum: string;
  plan: Roadmap;
  answers: RoadmapSearch;
  visibleSemesters: number[];
  lastSemester: number;
  onNavigate: (semester: number) => void;
  update: (next: RoadmapSearch) => void;
  restart: () => void;
  actions: ReactNode;
}) {
  const { text } = useLocale("roadmap");
  return (
    <Overlay
      controlsLabel={text("Roadmap filters")}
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
          search={{ kurikulum }}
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
          onNavigate={onNavigate}
          lastSemester={lastSemester}
        />
      }
      primary={actions}
      viewControl={<RoadmapNotes plan={plan} target={answers.lulus} />}
    >
      <RoadmapFilters answers={answers} update={update} restart={restart} />
    </Overlay>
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
  const [navigation, setNavigation] = useState<{ semester: number } | null>(null);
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
  useKeyboardShortcuts(
    Object.fromEntries(
      Array.from({ length: Math.min(lastSemester, 8) }, (_, index) => [
        String(index + 1),
        { run: () => navigateToSemester(index + 1), description: "Go to semester {{v0}}" },
      ]),
    ),
  );
  const selected = plan.courses.find((x) => x.course.id === selectedId);
  const data = input.edition.curriculum;
  const detailsData = {
    ...data,
    all: [
      ...data.all,
      ...plan.courses
        .filter((x) => !data.all.some((c) => c.id === x.course.id))
        .map((x) => x.course),
    ],
  };
  return (
    <div className="h-[calc(100dvh-var(--app-header-height))] w-full overflow-hidden bg-bg-weak-25 text-text-strong-950">
      <RoadmapOverlay
        kurikulum={data.id}
        plan={plan}
        answers={answers}
        visibleSemesters={visibleSemesters}
        lastSemester={lastSemester}
        onNavigate={navigateToSemester}
        update={update}
        restart={restart}
        actions={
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
            <RoadmapShare selection={JSON.stringify(answers)} />
          </div>
        }
      />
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
        data={detailsData}
        relations={plan.relations}
        select={choose}
        close={() => setSelectedId(null)}
        footer={
          selected && (
            <PlannedCourseFooter
              selected={selected}
              plan={plan}
              input={input}
              onReplace={(originalId, id) => {
                update({ ...answers, ganti: { ...answers.ganti, [originalId]: id } });
                setSelectedId(id);
              }}
            />
          )
        }
      />
    </div>
  );
}
