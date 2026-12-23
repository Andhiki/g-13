import { createFileRoute } from "@tanstack/react-router";
import { AlumniPage } from "./alumni/-components/AlumniPage";
import { brandName, formatMessage, homeBreadcrumb, pageTitle, publicPageHead } from "@/seo/head";
import { canonicalUrl } from "@/seo/site";

export const Route = createFileRoute("/_public/alumni")({
  head: ({ match }) => {
    const common = match.context.common;
    const page = formatMessage(common, "Meet Our Alumni");
    return publicPageHead({
      pathname: "/alumni",
      title: pageTitle(page, brandName(common)),
      description: formatMessage(
        common,
        "Meet UGM Computer Science alumni building products, leading engineering teams, and growing technology careers across Indonesia and worldwide.",
      ),
      common,
      breadcrumbs: [homeBreadcrumb(common), { name: page, url: canonicalUrl("/alumni") }],
    });
  },
  component: AlumniPage,
});
