import { createFileRoute, Outlet } from "@tanstack/react-router";
import { brandName, formatMessage, homeBreadcrumb, pageTitle, publicPageHead } from "@/seo/head";
import { canonicalUrl } from "@/seo/site";

export const Route = createFileRoute("/_public/lecturers")({
  ssr: false,
  // Child routes are skipped on the server when `ssr: false` is set here, so provide the
  // fallback SEO head on this layout so `/lecturers` and `/lecturers/<id>` still render
  // canonical, title, description, OG tags, and breadcrumbs server-side.
  head: ({ match, matches }) => {
    const common = match.context.common;
    const page = formatMessage(common, "Lecturers & Reviews");
    const rootData: unknown = matches[0]?.loaderData;
    const pathname =
      rootData &&
      typeof rootData === "object" &&
      "pathname" in rootData &&
      typeof rootData.pathname === "string"
        ? rootData.pathname
        : match.pathname;
    return publicPageHead({
      pathname,
      title: pageTitle(page, brandName(common)),
      description: formatMessage(
        common,
        "Read community reviews and student experiences with UGM Computer Science lecturers to compare teaching styles and pick courses confidently.",
      ),
      common,
      breadcrumbs: [homeBreadcrumb(common), { name: page, url: canonicalUrl("/lecturers") }],
    });
  },
  component: () => <Outlet />,
});
