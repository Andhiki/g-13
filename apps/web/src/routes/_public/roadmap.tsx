import { createFileRoute } from "@tanstack/react-router";
import { RoadmapPage } from "./roadmap/-components/RoadmapPage";
import { validateRoadmapSearch } from "./roadmap/-shared/search";
import { pageHead } from "./-page-meta";
import { curriculumCatalogQuery, curriculumQuizCatalogQuery } from "@/curriculum/queries";

export const Route = createFileRoute("/_public/roadmap")({
  validateSearch: validateRoadmapSearch,
  loaderDeps: ({ search }) => ({ hasil: search.hasil }),
  loader: async ({ context, deps }) => {
    if (deps.hasil) {
      await context.queryClient.ensureQueryData(curriculumCatalogQuery());
    } else {
      await context.queryClient.ensureQueryData(curriculumQuizCatalogQuery());
    }
  },
  head: ({ match }) =>
    pageHead(
      match.context.common["Personal Roadmap"],
      match.context.common[
        "Plan your UGM Computer Science studies by semester, curriculum, specialization, activities, and a 7- or 8-semester graduation target."
      ],
    ),
  component: RoadmapPage,
});
