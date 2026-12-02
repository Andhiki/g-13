import { useCallback, useMemo, useState } from "react";
import { getRouteApi, useSearch } from "@tanstack/react-router";
import { getCurriculum, getRelations, isCurriculumId, type CurriculumId } from "@g13/curriculum";
import { getPreparedMap } from "../shared/prepared-maps";

const route = getRouteApi("/_public/");

export function useCurriculumExplorer() {
  // The page stays mounted (hidden) while other pages show; their URLs have no curriculum
  // search, so keep the last one instead of throwing.
  const current = useSearch({ from: "/_public/", shouldThrow: false });
  const [last, setLast] = useState(current);
  if (current && (current.kurikulum !== last?.kurikulum || current.mk !== last.mk))
    setLast(current);
  const { kurikulum: curriculum, mk: courseId } = (current ?? last)!;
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
  const map = useMemo(() => {
    const prepared = getPreparedMap(curriculum, selected?.id ?? null);
    return {
      ...prepared,
      nodes: prepared.nodes.map((node) =>
        node.type === "course" ? { ...node, data: { ...node.data, choose: selectCourse } } : node,
      ),
    };
  }, [curriculum, selected?.id, selectCourse]);

  return {
    curriculum,
    data,
    relations,
    selected,
    view,
    map,
    setView,
    changeVersion,
    selectCourse,
    closeDetails,
  };
}
