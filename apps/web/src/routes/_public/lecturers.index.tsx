import { createFileRoute } from "@tanstack/react-router";
import { LecturerReviewsPage } from "./lecturers/-components/LecturerReviewsPage";
import { lecturerDirectoryQueryOptions } from "./lecturers/-client/queries";

import { validateLecturerSearch } from "./lecturers/-shared/search";

export const Route = createFileRoute("/_public/lecturers/")({
  validateSearch: validateLecturerSearch,
  loader: async ({ context }) => {
    await context.queryClient.query(lecturerDirectoryQueryOptions());
  },
  head: ({ match }) => ({
    meta: [
      { title: match.context.common["Lecturers and reviews"] },
      { property: "og:title", content: match.context.common["Lecturers and reviews"] },
      {
        name: "description",
        content:
          match.context.common["Browse community experiences with Ilmu Komputer UGM lecturers."],
      },
    ],
  }),
  component: LecturerReviewsPage,
});
