import { createFileRoute } from "@tanstack/react-router";
import { LecturerDetailPage } from "./lecturers/-components/LecturerDetailPage";
import {
  lecturerDetailQueryOptions,
  lecturerReviewsQueryOptions,
} from "./lecturers/-client/queries";

export const Route = createFileRoute("/_public/lecturers/$lecturerId")({
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.query(lecturerDetailQueryOptions(params.lecturerId)),
      context.queryClient.fetchInfiniteQuery(lecturerReviewsQueryOptions(params.lecturerId)),
    ]);
  },
  head: ({ match }) => {
    const data = match.context.queryClient.getQueryData(
      lecturerDetailQueryOptions(match.params.lecturerId).queryKey,
    );
    const title = data
      ? `${data.lecturer.name} · ${match.context.common["Lecturers and reviews"]}`
      : match.context.common["Lecturers and reviews"];
    return {
      meta: [
        { title },
        { property: "og:title", content: title },
        {
          name: "description",
          content:
            match.context.common["Browse community experiences with Ilmu Komputer UGM lecturers."],
        },
      ],
    };
  },
  component: LecturerDetailRoute,
});

function LecturerDetailRoute() {
  const { lecturerId } = Route.useParams();
  return <LecturerDetailPage key={lecturerId} lecturerId={lecturerId} />;
}
