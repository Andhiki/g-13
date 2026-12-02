import { createFileRoute } from "@tanstack/react-router";
import { validateCurriculumSearch } from "@/search";

export const Route = createFileRoute("/_public/")({
  validateSearch: validateCurriculumSearch,
  // The `_public` layout renders the curriculum page so it can stay mounted between visits.
  component: () => null,
});
