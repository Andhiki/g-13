import type { CourseCategory } from "@g13/domain/curricula";
import { editionFor } from "@/curriculum/edition";
import { useCurriculumCatalog } from "@/curriculum/queries";
import { useState } from "react";
import { getRouteApi, useSearch } from "@tanstack/react-router";
import type { HistoryState } from "@tanstack/react-router";
import { useCourseTrail } from "@/courses/course-trail";
import { useMissingCourseNotice } from "@/courses/use-missing-course-notice";
import { getPreparedMap } from "../shared/prepared-maps";

const route = getRouteApi("/_public/");

export function useCurriculumExplorer() {
  // The page stays mounted (hidden) while other pages show; their URLs have no curriculum
  // search, so keep the last one instead of throwing.
  const current = useSearch({ from: "/_public/", shouldThrow: false });
  const [last, setLast] = useState(current);
  if (
    current &&
    (current.kurikulum !== last?.kurikulum ||
      current.mk !== last?.mk ||
      current.tampilan !== last?.tampilan ||
      current.kategori !== last?.kategori)
  ) {
    setLast(current);
  }
  const { kurikulum, mk: courseId, tampilan, kategori } = current ?? last ?? {};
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
      nextCategory = kategori ?? null,
      ...entry
    }: {
      nextView?: "map" | "list";
      nextCategory?: string | null;
      replace?: boolean;
      state?: HistoryState;
    } = {},
  ) => {
    // react-doctor-disable-next-line react-doctor/tanstack-start-no-navigate-in-render
    void navigate({
      search: {
        kurikulum: version,
        mk: id ?? undefined,
        tampilan: nextView === "list" ? "daftar" : undefined,
        kategori: nextCategory ?? undefined,
      },
      replace: true,
      resetScroll: false,
      ...entry,
    });
  };

  const data = edition.curriculum;
  const relations = edition.relations;
  const selected = data.all.find((course) => course.id === courseId) ?? null;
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
  const changeCategory = (nextCategory: CourseCategory | null) =>
    updateUrl(curriculum, courseId ?? null, { nextCategory });
  /** Replaces the entry, as a course that is open may have been opened with the filter on. */
  const closeDetailsAndClearCategory = () => updateUrl(curriculum, null, { nextCategory: null });
  useMissingCourseNotice(current?.mk !== undefined && selected === null, () =>
    updateUrl(curriculum, null),
  );
  const prepared = getPreparedMap(edition, selected?.id ?? null);
  const map = {
    ...prepared,
    nodes: prepared.nodes.map((node) =>
      node.type === "course" ? { ...node, data: { ...node.data, choose: selectCourse } } : node,
    ),
  };

  return {
    curriculum,
    data,
    relations,
    selected,
    view,
    category: kategori,
    map,
    toggleView,
    changeVersion,
    selectCourse,
    closeDetails,
    changeCategory,
    closeDetailsAndClearCategory,
  };
}
