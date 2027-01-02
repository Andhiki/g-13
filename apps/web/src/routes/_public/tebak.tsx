import { createFileRoute } from "@tanstack/react-router";
import { PuzzlePage } from "./tebak/-components/PuzzlePage";
import { brandName, formatMessage, homeBreadcrumb, pageTitle, publicPageHead } from "@/seo/head";
import { canonicalUrl } from "@/seo/site";

export const Route = createFileRoute("/_public/tebak")({
  head: ({ match }) => {
    const common = match.context.common;
    const page = formatMessage(common, "Guess the Course");
    return publicPageHead({
      pathname: "/tebak",
      title: pageTitle(page, brandName(common)),
      description: formatMessage(
        common,
        "A daily puzzle: name the UGM Computer Science course from the topics in its syllabus.",
      ),
      common,
      breadcrumbs: [homeBreadcrumb(common), { name: page, url: canonicalUrl("/tebak") }],
    });
  },
  component: PuzzlePage,
});
