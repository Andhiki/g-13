import { createFileRoute } from "@tanstack/react-router";
import { RoadmapPage } from "./roadmap/-components/RoadmapPage";
import { validateRoadmapSearch } from "./roadmap/-shared/search";

export const Route = createFileRoute("/_public/roadmap")({
  validateSearch: validateRoadmapSearch,
  head: ({ match }) => ({
    meta: [
      { title: match.context.common["Personal Roadmap"] },
      { property: "og:title", content: match.context.common["Personal Roadmap"] },
      {
        name: "description",
        content:
          match.context.common[
            "Plan your UGM Computer Science studies by semester, curriculum, specialization, activities, and a 7- or 8-semester graduation target."
          ],
      },
      {
        property: "og:description",
        content:
          match.context.common[
            "Plan your UGM Computer Science studies by semester, curriculum, specialization, activities, and a 7- or 8-semester graduation target."
          ],
      },
    ],
  }),
  component: RoadmapPage,
});
