import { createFileRoute } from "@tanstack/react-router";
import { AlumniDirectory } from "./alumni/-components/AlumniDirectory";
import { loadAlumniDirectoryPage } from "@/server/alumni/handler";
import { Loading } from "@/ui/loading";

// The trailing underscore keeps this route outside the `/alumni` layout, so the
// featured page keeps its own header and this directory owns a full-width view.
export const Route = createFileRoute("/_public/alumni_/all")({
  loader: () => loadAlumniDirectoryPage(),
  pendingMs: 150,
  pendingMinMs: 300,
  pendingComponent: () => (
    <main className="flex min-h-[calc(100dvh-var(--app-header-height))]">
      <Loading />
    </main>
  ),
  head: ({ match }) => ({
    meta: [
      { title: match.context.common["All alumni"] },
      { property: "og:title", content: match.context.common["All alumni"] },
      {
        name: "description",
        content:
          match.context.common[
            "Direktori alumni Ilmu Komputer UGM: cari berdasarkan nama, angkatan, atau tempat berkarya."
          ],
      },
      {
        property: "og:description",
        content:
          match.context.common[
            "Direktori alumni Ilmu Komputer UGM: cari berdasarkan nama, angkatan, atau tempat berkarya."
          ],
      },
    ],
  }),
  component: AlumniDirectoryRoute,
});

function AlumniDirectoryRoute() {
  return <AlumniDirectory initialData={Route.useLoaderData()} />;
}
