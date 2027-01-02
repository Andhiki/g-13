import { useLocale } from "@/useLocale";
import { Typography } from "@/ui/typography";
import { useRef, useState } from "react";
import type { CourseCategory } from "@g13/domain/curricula";
import { assignedCoreSemester, courseLabels, isCore } from "@/courses/course-utils";
import { courseLayout } from "@/courses/layout";
import { CourseDetails } from "@/courses/CourseDetails";
import { CourseCategoryFilter, CurriculumVersionFilter } from "./CourseFilters";
import { CourseList } from "./CourseList";
import { CourseSearch } from "./CourseSearch";
import { CurriculumMap } from "./CurriculumMap";
import { SemesterFilter } from "@/graph/SemesterFilter";
import { semesterShortcuts } from "@/graph/graph-builder";
import { ViewSwitch } from "./ViewSwitch";
import { Overlay } from "@/graph/Overlay";
import { useCurriculumExplorer } from "../client/useCurriculumExplorer";
import { useKeyboardShortcuts } from "@/ui/shortcuts";

export function CurriculumPage() {
  const { text } = useLocale();
  const explorer = useCurriculumExplorer();
  const { curriculum, data, relations, selected, view, map } = explorer;

  const [resetVersion, setResetVersion] = useState(0);
  const [visibleSemesters, setVisibleSemesters] = useState<number[]>([]);
  const [chosenCategory, setChosenCategory] = useState<CourseCategory | null>(null);
  const categories = [...new Set(data.all.flatMap(courseLabels))];
  // The editions have different categories; one the other edition lacks filters nothing.
  const category = categories.find((item) => item === chosenCategory) ?? null;
  const listedCourses = category
    ? data.all.filter((course) => courseLabels(course).some((label) => label === category))
    : data.all;
  const [detailsHeight, setDetailsHeight] = useState(courseLayout.sheetHeights[0]);
  const stageRef = useRef<HTMLDivElement>(null);
  const [semesterNavigation, setSemesterNavigation] = useState<{ semester: number } | null>(null);
  const reportSemesters = (next: number[]) => {
    setVisibleSemesters((previous) => (previous.join(",") === next.join(",") ? previous : next));
  };
  const navigateToSemester = (semester: number) => {
    if (semester > map.lastSemester) return;
    explorer.closeDetails();
    // The filter may hide every course of the semester that was asked for.
    if (!listedCourses.some((x) => isCore(x) && assignedCoreSemester(x) === semester)) {
      setChosenCategory(null);
    }
    setSemesterNavigation({ semester });
  };
  useKeyboardShortcuts({
    ...semesterShortcuts(map.lastSemester, navigateToSemester),
    v: {
      run: explorer.toggleView,
      description: "Switch view",
    },
  });

  return (
    <div
      className={
        view === "map"
          ? "flex h-[calc(100dvh-var(--app-header-height))] w-full flex-col overflow-hidden bg-bg-white-0"
          : "min-h-[calc(100dvh-var(--app-header-height))] w-full bg-bg-white-0"
      }
    >
      <Overlay
        shortcutDescription="Toggle curriculum selection"
        navigation={
          <SemesterFilter
            visible={view === "map" && selected ? [] : visibleSemesters}
            onNavigate={navigateToSemester}
            lastSemester={map.lastSemester}
          />
        }
        leading={<ViewSwitch view={view} onToggle={explorer.toggleView} />}
        primary={
          <CourseSearch
            key={curriculum}
            data={data}
            onSelect={(course) => explorer.selectCourse(course.id)}
          />
        }
      >
        <CurriculumVersionFilter
          curriculum={curriculum}
          onChange={(value) => {
            setSemesterNavigation(null);
            explorer.changeVersion(value);
          }}
        />
      </Overlay>
      <main
        style={{
          "--course-sheet-height": `${detailsHeight}dvh`,
          "--course-details-width": `${courseLayout.detailsWidth}px`,
        }}
        className={
          view === "map"
            ? "fixed inset-x-0 bottom-0 top-[var(--app-header-height)] overflow-hidden bg-bg-weak-25 text-text-strong-950"
            : "min-h-[calc(100dvh-var(--app-header-height))] text-text-strong-950"
        }
      >
        <div
          ref={stageRef}
          aria-hidden={view !== "map"}
          inert={view !== "map"}
          className="fixed inset-x-0 bottom-0 top-[var(--app-header-height)] overflow-hidden"
          style={{ opacity: view === "map" ? 1 : 0 }}
        >
          <CurriculumMap
            stageRef={stageRef}
            active={view === "map"}
            navigation={semesterNavigation}
            resetVersion={resetVersion}
            onReset={() => {
              setSemesterNavigation(null);
              explorer.closeDetails();
              setResetVersion((version) => version + 1);
            }}
            onVisibleSemesters={reportSemesters}
            close={explorer.closeDetails}
            curriculum={curriculum}
            selectedId={selected?.id ?? null}
            nodes={map.nodes}
            edges={map.edges}
          />
        </div>
        {view === "list" && (
          <section
            className={`bg-bg-white-0 px-4 pb-[76px] pt-32 text-text-strong-950 transition-[padding] duration-200 ease-out motion-reduce:transition-none max-[1100px]:pt-36 max-[640px]:pt-28 ${selected ? "min-[650px]:pl-[calc(var(--course-details-width)+16px)] max-[650px]:pb-[calc(var(--course-sheet-height)+76px)]" : ""}`}
          >
            <div className="mx-auto max-w-3xl">
              <div className="mb-8 flex items-center justify-between gap-4 max-[640px]:mb-4">
                <Typography as="h1" variant="title" color="strong" className="m-0">
                  {text("Courses")}
                </Typography>
                <CourseCategoryFilter
                  categories={categories}
                  category={category}
                  onChange={setChosenCategory}
                />
              </div>
              <CourseList
                navigation={semesterNavigation}
                onVisibleSemesters={reportSemesters}
                courses={listedCourses}
                selectedId={selected?.id ?? null}
                select={explorer.selectCourse}
              />
            </div>
          </section>
        )}
        <CourseDetails
          onHeightChange={setDetailsHeight}
          modal={false}
          course={selected}
          data={data}
          relations={relations}
          select={explorer.selectCourse}
          close={explorer.closeDetails}
        />
      </main>
    </div>
  );
}
