import { useCallback, useMemo, useRef, useState } from "react";
import { getRouteApi, useSearch } from "@tanstack/react-router";
import { getCurriculum, getRelations, isCurriculumId, type CurriculumId } from "@g13/curriculum";
import { getPreparedMap } from "../shared/prepared-maps";
import { coreSemesters } from "@/courses/course-utils";
import { useCourseProgress } from "./useCourseProgress";

const route = getRouteApi("/_public/");

/**
 * With `highlight`, map nodes show each course's unlock state from the student's progress.
 * With `marking`, tapping a card ticks it as passed and semester lanes get a tick-all button.
 */
export function useCurriculumExplorer({ highlight = false, marking = false } = {}) {
  // The page stays mounted (hidden) while other pages show; their URLs have no curriculum
  // search, so keep the last one instead of throwing.
  const current = useSearch({ from: "/_public/", shouldThrow: false });
  const last = useRef(current);
  if (current) last.current = current;
  const { kurikulum: curriculum, mk: courseId } = (current ?? last.current)!;
  const navigate = route.useNavigate();
  const [view, setView] = useState<"map" | "list">("map");

  const updateUrl = useCallback(
    (version: CurriculumId, id: string | null) => {
      void navigate({
        search: { kurikulum: version, mk: id ?? undefined },
        replace: true,
        resetScroll: false,
      });
    },
    [navigate],
  );

  const data = getCurriculum(curriculum);
  const progress = useCourseProgress(curriculum);
  const unlock = highlight ? progress.status : null;
  const relations = getRelations(curriculum);
  const selectCourse = useCallback(
    (id: string) => {
      updateUrl(curriculum, id);
    },
    [curriculum, updateUrl],
  );
  const selected = data.all.find((course) => course.id === courseId) ?? null;
  const changeVersion = useCallback(
    (value: string) => {
      if (!isCurriculumId(value)) return;
      updateUrl(value, null);
    },
    [updateUrl],
  );
  const closeDetails = useCallback(() => updateUrl(curriculum, null), [curriculum, updateUrl]);
  const { passed, setPassed, setManyPassed } = progress;
  const semesterCourses = useMemo(() => {
    const bySemester = new Map<number, string[]>();
    for (const course of data.all) {
      for (const semester of coreSemesters(course)) {
        bySemester.set(semester, [...(bySemester.get(semester) ?? []), course.id]);
      }
    }
    return bySemester;
  }, [data]);
  const togglePassed = useCallback(
    (id: string) => setPassed(id, !passed.has(id)),
    [passed, setPassed],
  );
  const map = useMemo(() => {
    const prepared = getPreparedMap(curriculum, marking ? null : (selected?.id ?? null));
    return {
      ...prepared,
      nodes: prepared.nodes.map((node) => {
        if (node.type === "course") {
          const id = node.data.course.id;
          return {
            ...node,
            data: {
              ...node.data,
              choose: selectCourse,
              progress: marking ? null : (unlock?.get(id)?.state ?? null),
              mark: marking ? { passed: passed.has(id), toggle: togglePassed } : null,
            },
          };
        }
        const semester = Number(node.id.replace("lane-semester-", ""));
        const ids = semesterCourses.get(semester);
        if (!marking || !ids?.length) return node;
        const allPassed = ids.every((id) => passed.has(id));
        return {
          ...node,
          data: { ...node.data, bulk: { allPassed, run: () => setManyPassed(ids, !allPassed) } },
        };
      }),
    };
  }, [
    curriculum,
    selected?.id,
    selectCourse,
    unlock,
    marking,
    passed,
    togglePassed,
    semesterCourses,
    setManyPassed,
  ]);

  return {
    curriculum,
    data,
    relations,
    progress,
    selected,
    view,
    map,
    setView,
    changeVersion,
    selectCourse,
    closeDetails,
  };
}
