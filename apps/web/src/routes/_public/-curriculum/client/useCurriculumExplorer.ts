import { editionFor } from "@/curriculum/edition";
import { useCurriculumCatalog } from "@/curriculum/queries";
import { useState } from "react";
import { getRouteApi, useSearch } from "@tanstack/react-router";
import type { HistoryState } from "@tanstack/react-router";
import { useCourseTrail } from "@/courses/course-trail";
import { getPreparedMap } from "../shared/prepared-maps";

const route = getRouteApi("/_public/");

export function useCurriculumExplorer() {
  // The page stays mounted (hidden) while other pages show; their URLs have no curriculum
  // search, so keep the last one instead of throwing.
  const currentSearch = useSearch({ from: "/_public/", shouldThrow: false });
  const [lastSearch, setLastSearch] = useState(currentSearch);
  if (
    currentSearch &&
    (currentSearch.kurikulum !== lastSearch?.kurikulum ||
      currentSearch.mk !== lastSearch?.mk ||
      currentSearch.tampilan !== lastSearch?.tampilan)
  ) {
    setLastSearch(currentSearch);
  }
  const { kurikulum, mk: courseId, tampilan } = currentSearch ?? lastSearch ?? {};
  const view: "map" | "list" = tampilan === "daftar" ? "list" : "map";
  const catalog = useCurriculumCatalog();
  const edition = editionFor(catalog, kurikulum);
  const curriculum = edition.curriculum.id;
  const navigate = route.useNavigate();
  const trail = useCourseTrail();

  const updateUrl = (
    version: string,
    id: string | null,
    {
      nextView = view,
      ...entry
    }: { nextView?: "map" | "list"; replace?: boolean; state?: HistoryState } = {},
  ) => {
    // react-doctor-disable-next-line react-doctor/tanstack-start-no-navigate-in-render
    void navigate({
      search: {
        kurikulum: version,
        mk: id ?? undefined,
        tampilan: nextView === "list" ? "daftar" : undefined,
      },
      replace: true,
      resetScroll: false,
      ...entry,
    });
  };

  const curriculumData = edition.curriculum;
  const relations = edition.relations;
  const selected = curriculumData.all.find((course) => course.id === courseId) ?? null;
  const selectCourse = (id: string) => {
    if (id !== selected?.id) updateUrl(curriculum, id, trail.open(selected !== null));
  };
  const changeVersion = (value: string) => {
    updateUrl(value, null);
  };
  const closeDetails = () => {
    if (!trail.close()) updateUrl(curriculum, null);
  };
  const toggleView = () =>
    updateUrl(curriculum, courseId ?? null, { nextView: view === "map" ? "list" : "map" });
  const prepared = getPreparedMap(edition, selected?.id ?? null);
  const map = {
    ...prepared,
    nodes: prepared.nodes.map((node) =>
      node.type === "course" ? { ...node, data: { ...node.data, choose: selectCourse } } : node,
    ),
  };

  return {
    curriculum,
    data: curriculumData,
    relations,
    selected,
    view,
    map,
    toggleView,
    changeVersion,
    selectCourse,
    closeDetails,
  };
}
