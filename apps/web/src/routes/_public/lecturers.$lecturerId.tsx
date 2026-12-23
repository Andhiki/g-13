import { createFileRoute } from "@tanstack/react-router";
import { LecturerDetailPage } from "./lecturers/-components/LecturerDetailPage";
import {
  lecturerDetailQueryOptions,
  lecturerReviewsQueryOptions,
} from "./lecturers/-client/queries";
import { brandName, formatMessage, homeBreadcrumb, pageTitle, publicPageHead } from "@/seo/head";
import { canonicalUrl } from "@/seo/site";

export const Route = createFileRoute("/_public/lecturers/$lecturerId")({
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.query(lecturerDetailQueryOptions(params.lecturerId)),
      context.queryClient.fetchInfiniteQuery(lecturerReviewsQueryOptions(params.lecturerId)),
    ]);
  },
  head: ({ match }) => {
    const common = match.context.common;
    const brand = brandName(common);
    const lecturersLabel = formatMessage(common, "Lecturers & Reviews");
    const pathname = `/lecturers/${match.params.lecturerId}`;
    const url = canonicalUrl(pathname);
    const data = match.context.queryClient.getQueryData(
      lecturerDetailQueryOptions(match.params.lecturerId).queryKey,
    );
    const name = data?.lecturer.name;
    const title = name
      ? pageTitle(`${name} · ${lecturersLabel}`, brand)
      : pageTitle(lecturersLabel, brand);
    const description = name
      ? formatMessage(
          common,
          "Student reviews, ratings, and experiences with {{name}} at UGM Computer Science, including courses taught and teaching feedback.",
          { name },
        )
      : formatMessage(
          common,
          "Read community reviews and student experiences with UGM Computer Science lecturers to compare teaching styles and pick courses confidently.",
        );
    return publicPageHead({
      pathname,
      title,
      description,
      common,
      breadcrumbs: [
        homeBreadcrumb(common),
        { name: lecturersLabel, url: canonicalUrl("/lecturers") },
        ...(name ? [{ name, url }] : []),
      ],
    });
  },
  component: LecturerDetailRoute,
});

function LecturerDetailRoute() {
  const { lecturerId } = Route.useParams();
  return <LecturerDetailPage key={lecturerId} lecturerId={lecturerId} />;
}
