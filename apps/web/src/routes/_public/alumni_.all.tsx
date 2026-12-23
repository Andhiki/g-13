import { createFileRoute } from "@tanstack/react-router";
import { AlumniDirectory } from "./alumni/-components/AlumniDirectory";
import { AlumniDirectoryLoading } from "./alumni/-components/AlumniDirectoryLoading";
import { loadAlumniDirectoryPage } from "@/server/alumni/handler";
import { RouteErrorPage } from "../-StatusPage";
import { pageHead } from "./-page-meta";

// The trailing underscore keeps this route outside the `/alumni` layout, so the
// featured page keeps its own header and this directory owns a full-width view.
export const Route = createFileRoute("/_public/alumni_/all")({
  loader: () => loadAlumniDirectoryPage(),
  pendingMs: 150,
  pendingMinMs: 300,
  pendingComponent: AlumniDirectoryLoading,
  errorComponent: RouteErrorPage,
  head: ({ match }) =>
    pageHead(
      match.context.common["All alumni"],
      match.context.common[
        "Direktori alumni Ilmu Komputer UGM: cari berdasarkan nama, angkatan, atau tempat berkarya."
      ],
    ),
  component: AlumniDirectoryRoute,
});

function AlumniDirectoryRoute() {
  return <AlumniDirectory initialData={Route.useLoaderData()} />;
}
