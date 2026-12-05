import type { CurriculumEdition } from "@g13/domain/curricula";
import { RoadmapShare } from "./RoadmapShare";
import { useLocale } from "@/useLocale";
import { Typography } from "@/ui/typography";
import { useCallback, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { RiArrowLeftLine, RiFilter3Line } from "@remixicon/react";
import { Overlay } from "@/graph/Overlay";
import { SemesterFilter } from "@/graph/SemesterFilter";
import { RoadmapFilters } from "./RoadmapFilters";
import { RoadmapNotes } from "./RoadmapNotes";
import { buttonVariants } from "@/ui/button";
import { CourseDetails } from "@/courses/CourseDetails";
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
  answers,
  edition,
  onReplace,
}: {
  selected: Roadmap["courses"][number];
  plan: Roadmap;
  answers: RoadmapSearch;
  edition: CurriculumEdition;
  onReplace: (originalId: string, id: string) => void;
}) {
  const { text } = useLocale("roadmap");
  return (
    <div className="space-y-3">
      <Typography as="p" variant="paragraph" className="m-0">
        {text(kinds[selected.kind])} {text("· Planned semester")} {selected.semester}
      </Typography>
      {selected.kind === "elective" && (
        <ElectiveReplacement
          key={selected.course.id}
          item={selected}
          plan={plan}
          answers={answers}
          edition={edition}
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
  sourceTitle,
  onNavigate,
  update,
}: {
  kurikulum: string;
  plan: Roadmap;
  answers: RoadmapSearch;
  visibleSemesters: number[];
  lastSemester: number;
  sourceTitle: string;
  onNavigate: (semester: number) => void;
  update: (next: RoadmapSearch) => void;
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
            className: "pointer-events-auto",
          })}
        >
          <RiArrowLeftLine className="size-5" aria-hidden="true" />
          {text("Back")}
        </Link>
      }
      navigation={
        <SemesterFilter
          visible={visibleSemesters}
          onNavigate={onNavigate}
          lastSemester={lastSemester}
        />
      }
      search={null}
      viewControl={<RoadmapNotes plan={plan} target={answers.lulus} sourceTitle={sourceTitle} />}
    >
      <RoadmapFilters answers={answers} update={update} />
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
  const plan = useMemo(() => getRoadmap(input), [input]);
  const [navigation, setNavigation] = useState<{ semester: number } | null>(null);
  const [visibleSemesters, setVisibleSemesters] = useState<number[]>([]);
  const reportSemesters = useCallback((next: number[]) => {
    setVisibleSemesters((previous) => (previous.join(",") === next.join(",") ? previous : next));
  }, []);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const choose = useCallback((id: string) => setSelectedId(id), []);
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
  const detailsData = useMemo(
    () => ({
      ...data,
      all: [
        ...data.all,
        ...plan.courses
          .filter((x) => !data.all.some((c) => c.id === x.course.id))
          .map((x) => x.course),
      ],
    }),
    [data, plan],
  );
  return (
    <div className="h-[calc(100dvh-var(--app-header-height))] w-full overflow-hidden bg-bg-weak-25 text-text-strong-950">
      <main className="fixed inset-x-0 bottom-0 top-[var(--app-header-height)] overflow-hidden">
        <RoadmapGraph
          plan={plan}
          restart={restart}
          shareLink={<RoadmapShare selection={JSON.stringify(answers)} />}
          target={answers.lulus}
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
          })}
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
      <RoadmapOverlay
        kurikulum={data.id}
        plan={plan}
        answers={answers}
        visibleSemesters={visibleSemesters}
        lastSemester={lastSemester}
        sourceTitle={data.sourceTitle}
        onNavigate={navigateToSemester}
        update={update}
      />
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
              answers={answers}
              edition={input.edition}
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
