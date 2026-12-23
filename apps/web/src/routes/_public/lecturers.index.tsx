import { createFileRoute } from "@tanstack/react-router";
import { LecturerReviewsPage } from "./lecturers/-components/LecturerReviewsPage";
import { lecturerDirectoryQueryOptions } from "./lecturers/-client/queries";
import { validateLecturerSearch } from "./lecturers/-shared/search";
import { brandName, formatMessage, homeBreadcrumb, pageTitle, publicPageHead } from "@/seo/head";
import { canonicalUrl } from "@/seo/site";

export const Route = createFileRoute("/_public/lecturers/")({
  validateSearch: validateLecturerSearch,
  loader: async ({ context }) => {
    await context.queryClient.query(lecturerDirectoryQueryOptions());
  },
  head: ({ match }) => {
    const common = match.context.common;
    const page = formatMessage(common, "Lecturers & Reviews");
    return publicPageHead({
      pathname: "/lecturers",
      title: pageTitle(page, brandName(common)),
      description: formatMessage(
        common,
        "Read community reviews and student experiences with UGM Computer Science lecturers to compare teaching styles and pick courses confidently.",
      ),
      common,
      breadcrumbs: [homeBreadcrumb(common), { name: page, url: canonicalUrl("/lecturers") }],
    });
  },
  component: LecturerReviewsPage,
});
