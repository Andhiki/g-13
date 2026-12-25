import { createFileRoute } from "@tanstack/react-router";
import { curriculumCatalogQuery } from "@/curriculum/queries";
import { brandName, formatMessage, homeBreadcrumb, pageTitle, publicPageHead } from "@/seo/head";
import { canonicalUrl } from "@/seo/site";
import { ComparePage } from "./compare/-components/ComparePage";
import { validateCompareSearch } from "./compare/-shared/search";

export const Route = createFileRoute("/_public/compare")({
  validateSearch: validateCompareSearch,
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(curriculumCatalogQuery());
  },
  head: ({ match }) => {
    const common = match.context.common;
    const page = formatMessage(common, "Curriculum Comparison");
    return publicPageHead({
      pathname: "/compare",
      title: pageTitle(page, brandName(common)),
      description: formatMessage(
        common,
        "Compare UGM Computer Science Curriculum 2021 (rev. 2023) and Curriculum 2026 side by side: added, removed, renamed, SKS, semester, category, and prerequisite changes.",
      ),
      common,
      breadcrumbs: [homeBreadcrumb(common), { name: page, url: canonicalUrl("/compare") }],
    });
  },
  component: ComparePage,
});
