import { createFileRoute } from "@tanstack/react-router";
import { editionFor } from "@/curriculum/edition";
import { curriculumCatalogQueryOptions, expandCatalog } from "@/curriculum/queries";
import { validateCurriculumSearch } from "@/search";
import { buildHomeHead } from "@/seo/head";

export const Route = createFileRoute("/_public/")({
  validateSearch: validateCurriculumSearch,
  loader: async ({ context, location }) => {
    if (typeof window !== "undefined" && new URLSearchParams(location.searchStr).has("mk")) {
      void import("@/courses/CourseDetailsPanel");
    }
    await context.queryClient.ensureQueryData(curriculumCatalogQueryOptions());
  },
  head: ({ match }) => {
    const search = match.search;
    const rawCatalog = match.context.queryClient.getQueryData(
      curriculumCatalogQueryOptions().queryKey,
    );
    const catalog = rawCatalog ? expandCatalog(rawCatalog) : undefined;
    const edition =
      catalog && catalog.length > 0 ? editionFor(catalog, search.kurikulum) : undefined;
    const course =
      edition && search.mk
        ? edition.curriculum.all.find((entry) => entry.id === search.mk)
        : undefined;
    return buildHomeHead({
      language: match.context.language ?? "id",
      common: match.context.common,
      search,
      edition,
      course,
    });
  },
  // The `_public` layout renders the curriculum page so it can stay mounted between visits.
  component: () => null,
});
