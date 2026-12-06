import { editionFor } from "@/curriculum/edition";
import { useCurriculumCatalog } from "@/curriculum/queries";
import { useCallback, useMemo, useState } from "react";
import { getRouteApi, useSearch } from "@tanstack/react-router";
import { getPreparedMap } from "../shared/prepared-maps";

const route = getRouteApi("/_public/");

export function useCurriculumExplorer() {
  // The page stays mounted (hidden) while other pages show; their URLs have no curriculum
  // search, so keep the last one instead of throwing.
  const current = useSearch({ from: "/_public/", shouldThrow: false });
  const [last, setLast] = useState(current);
  if (current && (current.kurikulum !== last?.kurikulum || current.mk !== last?.mk))
    setLast(current);
  const { kurikulum, mk: courseId } = current ?? last ?? {};
  const catalog = useCurriculumCatalog();
  const edition = editionFor(catalog, kurikulum);
  const curriculum = edition.curriculum.id;
  const navigate = route.useNavigate();
  const [view, setView] = useState<"map" | "list">("map");

  const updateUrl = useCallback(
    (version: string, id: string | null) => {
      void navigate({
        search: { kurikulum: version, mk: id ?? undefined },
        replace: true,
        resetScroll: false,
      });
    },
    [navigate],
  );

  const data = edition.curriculum;
  const relations = edition.relations;
  const selectCourse = useCallback(
    (id: string) => {
      updateUrl(curriculum, id);
    },
    [curriculum, updateUrl],
  );
  const selected = data.all.find((course) => course.id === courseId) ?? null;
  const changeVersion = useCallback(
    (value: string) => {
      if (!catalog.some((item) => item.curriculum.id === value)) return;
      updateUrl(value, null);
    },
    [catalog, updateUrl],
  );
  const closeDetails = useCallback(() => updateUrl(curriculum, null), [curriculum, updateUrl]);
  const map = useMemo(() => {
    const prepared = getPreparedMap(edition, selected?.id ?? null);
    return {
      ...prepared,
      nodes: prepared.nodes.map((node) =>
        node.type === "course" ? { ...node, data: { ...node.data, choose: selectCourse } } : node,
      ),
    };
  }, [edition, selected?.id, selectCourse]);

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
