import { createFileRoute } from "@tanstack/react-router";
import { RoadmapPage } from "./roadmap/-components/RoadmapPage";
import { stripDefaultRoadmapSearch, validateRoadmapSearch } from "./roadmap/-shared/search";
import { pageHead } from "./-page-meta";
import { curriculumCatalogQuery } from "@/curriculum/queries";

export const Route = createFileRoute("/_public/roadmap")({
  validateSearch: validateRoadmapSearch,
  search: {
    middlewares: [stripDefaultRoadmapSearch],
  },
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(curriculumCatalogQuery());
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
