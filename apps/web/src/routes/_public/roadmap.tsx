import { createFileRoute } from "@tanstack/react-router";
import { RoadmapPage } from "./roadmap/-components/RoadmapPage";
import { stripDefaultRoadmapSearch, validateRoadmapSearch } from "./roadmap/-shared/search";
import {
  curriculumCatalogQueryOptions,
  curriculumQuizCatalogQueryOptions,
} from "@/curriculum/queries";
import { brandName, formatMessage, homeBreadcrumb, pageTitle, publicPageHead } from "@/seo/head";
import { canonicalUrl } from "@/seo/site";

export const Route = createFileRoute("/_public/roadmap")({
  validateSearch: validateRoadmapSearch,
  search: {
    middlewares: [stripDefaultRoadmapSearch],
  },
  loaderDeps: ({ search }) => ({ hasil: search.hasil }),
  loader: async ({ context, deps }) => {
    if (deps.hasil) {
      await context.queryClient.ensureQueryData(curriculumCatalogQueryOptions());
    } else {
      await context.queryClient.ensureQueryData(curriculumQuizCatalogQueryOptions());
    }
  },
  head: ({ match }) => {
    const common = match.context.common;
    const page = formatMessage(common, "Personal Roadmap");
    return publicPageHead({
      pathname: "/roadmap",
      title: pageTitle(page, brandName(common)),
      description: formatMessage(
        common,
        "Plan your UGM Computer Science roadmap by semester across the 2021 and 2026 curricula, specializations, internships, KKN, and graduation targets.",
      ),
      common,
      breadcrumbs: [homeBreadcrumb(common), { name: page, url: canonicalUrl("/roadmap") }],
    });
  },
  component: RoadmapPage,
});
