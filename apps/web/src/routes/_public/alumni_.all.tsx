import { createFileRoute } from "@tanstack/react-router";
import { AlumniDirectory } from "./alumni/-components/AlumniDirectory";
import { AlumniDirectoryLoading } from "./alumni/-components/AlumniDirectoryLoading";
import { loadAlumniDirectoryPage } from "@/server/alumni/handler";
import { RouteErrorPage } from "../-StatusPage";
import { brandName, formatMessage, homeBreadcrumb, pageTitle, publicPageHead } from "@/seo/head";
import { canonicalUrl } from "@/seo/site";

type AlumniDirectorySearch = { q?: string; angkatan?: number };

// The trailing underscore keeps this route outside the `/alumni` layout, so the
// featured page keeps its own header and this directory owns a full-width view.
export const Route = createFileRoute("/_public/alumni_/all")({
  validateSearch: ({ q, angkatan }: Record<string, unknown>): AlumniDirectorySearch => ({
    ...(typeof q === "string" && q.trim() && { q: q.trim() }),
    ...(typeof angkatan === "number" && { angkatan }),
  }),
  loader: () => loadAlumniDirectoryPage(),
  pendingMs: 150,
  pendingMinMs: 300,
  pendingComponent: AlumniDirectoryLoading,
  errorComponent: RouteErrorPage,
  head: ({ match }) => {
    const common = match.context.common;
    const alumniLabel = formatMessage(common, "Meet Our Alumni");
    const page = formatMessage(common, "All Alumni");
    return publicPageHead({
      pathname: "/alumni/all",
      title: pageTitle(page, brandName(common)),
      description: formatMessage(
        common,
        "Search the full UGM Computer Science alumni directory by name, graduation cohort, engineering role, or current company across technology.",
      ),
      common,
      breadcrumbs: [
        homeBreadcrumb(common),
        { name: alumniLabel, url: canonicalUrl("/alumni") },
        { name: page, url: canonicalUrl("/alumni/all") },
      ],
    });
  },
  component: AlumniDirectoryRoute,
});

function AlumniDirectoryRoute() {
  return <AlumniDirectory initialData={Route.useLoaderData()} />;
}
