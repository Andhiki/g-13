import { createFileRoute } from "@tanstack/react-router";
import { curriculumCatalogQuery } from "@/curriculum/queries";
import { validateCurriculumSearch } from "@/search";

export const Route = createFileRoute("/_public/")({
  validateSearch: validateCurriculumSearch,
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(curriculumCatalogQuery());
  },
  // The `_public` layout renders the curriculum page so it can stay mounted between visits.
  component: () => null,
});
