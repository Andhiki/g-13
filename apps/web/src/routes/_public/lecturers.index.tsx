import { createFileRoute } from "@tanstack/react-router";
import { LecturerReviewsPage } from "./lecturers/-components/LecturerReviewsPage";
import { lecturerDirectoryQueryOptions } from "./lecturers/-client/queries";
import { validateLecturerSearch } from "./lecturers/-shared/search";
import { brandName, formatMessage, homeBreadcrumb, pageTitle, publicPageHead } from "@/seo/head";
import { canonicalUrl } from "@/seo/site";
import { Typography } from "@/ui/typography";
import { useLocale } from "@/useLocale";

function LecturersShell() {
  const { text } = useLocale("lecturers");
  return (
    <main className="min-h-[calc(100dvh-var(--app-header-height))] bg-bg-white-0 px-5 py-10 text-text-strong-950 sm:px-8 sm:py-12 lg:px-12">
      <div className="mx-auto grid max-w-4xl grid-cols-1 gap-6 sm:gap-8">
        <header>
          <Typography as="h1" variant="title" className="m-0">
            {text("Lecturers and reviews")}
          </Typography>
        </header>
      </div>
    </main>
  );
}

export const Route = createFileRoute("/_public/lecturers/")({
  // The directory renders in the browser to keep Worker CPU low; the server sends its head and shell.
  ssr: false,
  pendingComponent: LecturersShell,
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
