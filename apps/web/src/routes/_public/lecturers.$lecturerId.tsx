import { createFileRoute } from "@tanstack/react-router";
import { LecturerDetailPage } from "./lecturers/-components/LecturerDetailPage";
import {
  lecturerDetailQueryOptions,
  lecturerReviewsQueryOptions,
} from "./lecturers/-client/queries";
import { validateLecturerDetailSearch } from "./lecturers/-shared/search";
import {
  brandName,
  formatMessage,
  homeBreadcrumb,
  noIndexPageHead,
  pageTitle,
  publicPageHead,
} from "@/seo/head";
import { canonicalUrl } from "@/seo/site";

export const Route = createFileRoute("/_public/lecturers/$lecturerId")({
  validateSearch: validateLecturerDetailSearch,
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.query(lecturerDetailQueryOptions(params.lecturerId)),
      // Review text and display names stay out of the HTML that crawlers and link previews read:
      // the server sends the lecturer's summary, and the browser loads the reviews.
      import.meta.env.SSR
        ? undefined
        : context.queryClient.fetchInfiniteQuery(lecturerReviewsQueryOptions(params.lecturerId)),
    ]);
  },
  head: ({ match }) => {
    const common = match.context.common;
    const lecturersLabel = formatMessage(common, "Lecturers & Reviews");
    const { lecturerId } = match.params;
    const name = match.context.queryClient.getQueryData(
      lecturerDetailQueryOptions(lecturerId).queryKey,
    )?.lecturer.name;
    // The summary did not load, so there is no page to index. A missing lecturer answers 404.
    if (!name) return noIndexPageHead(lecturersLabel, common);
    const pathname = `/lecturers/${lecturerId}`;
    return publicPageHead({
      pathname,
      title: pageTitle(`${name} · ${lecturersLabel}`, brandName(common)),
      description: formatMessage(
        common,
        "Student reviews, ratings, and experiences with {{name}} at UGM Computer Science, including courses taught and teaching feedback.",
        { name },
      ),
      common,
      breadcrumbs: [
        homeBreadcrumb(common),
        { name: lecturersLabel, url: canonicalUrl("/lecturers") },
        { name, url: canonicalUrl(pathname) },
      ],
    });
  },
  component: LecturerDetailRoute,
});

function LecturerDetailRoute() {
  const { lecturerId } = Route.useParams();
  return <LecturerDetailPage key={lecturerId} lecturerId={lecturerId} />;
}
