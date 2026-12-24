import { createFileRoute } from "@tanstack/react-router";
import { learningResourcesQueryOptions } from "./resources/-client/queries";
import { ResourcesPage } from "./resources/-components/ResourcesPage";
import { brandName, formatMessage, homeBreadcrumb, pageTitle, publicPageHead } from "@/seo/head";
import { canonicalUrl } from "@/seo/site";

export const Route = createFileRoute("/_public/resources")({
  loader: async ({ context }) => {
    await context.queryClient.fetchQuery(learningResourcesQueryOptions());
  },
  head: ({ match }) => {
    const common = match.context.common;
    const page = formatMessage(common, "Helpful Resources");
    return publicPageHead({
      pathname: "/resources",
      title: pageTitle(page, brandName(common)),
      description: formatMessage(
        common,
        "Curated UGM Computer Science learning resources: course study guides, thesis writing references, career materials, and links to past exam archives.",
      ),
      common,
      breadcrumbs: [homeBreadcrumb(common), { name: page, url: canonicalUrl("/resources") }],
    });
  },
  component: ResourcesPage,
});
