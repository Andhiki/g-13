import { createFileRoute } from "@tanstack/react-router";
import { AlumniPage } from "./alumni/-components/AlumniPage";
import { pageHead } from "./-page-meta";

export const Route = createFileRoute("/_public/alumni")({
  head: ({ match }) =>
    pageHead(
      match.context.common["Meet Our Alumni"],
      match.context.common[
        "Meet Ilmu Komputer UGM alumni building products, leading teams, and growing careers across technology."
      ],
    ),
  component: AlumniPage,
});
