import { createFileRoute } from "@tanstack/react-router";
import { curriculumCatalogQuery } from "@/curriculum/queries";
import { brandName, formatMessage, homeBreadcrumb, pageTitle, publicPageHead } from "@/seo/head";
import { canonicalUrl } from "@/seo/site";
import { PraKrsPage } from "./pra-krs/-components/PraKrsPage";

export const Route = createFileRoute("/_public/pra-krs")({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(curriculumCatalogQuery());
  },
  head: ({ match }) => {
    const common = match.context.common;
    const page = formatMessage(common, "Pra-KRS Planner");
    return publicPageHead({
      pathname: "/pra-krs",
      title: pageTitle(page, brandName(common)),
      description: formatMessage(
        common,
        "Prepare your upcoming UGM Computer Science KRS draft with academic history, SKS checks, prerequisite warnings, and a print-ready summary to verify in SIMASTER.",
      ),
      common,
      breadcrumbs: [homeBreadcrumb(common), { name: page, url: canonicalUrl("/pra-krs") }],
    });
  },
  component: PraKrsPage,
});
