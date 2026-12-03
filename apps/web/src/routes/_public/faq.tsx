import { createFileRoute } from "@tanstack/react-router";
import { FaqPage } from "./faq/-components/FaqPage";
import { pageHead } from "./-page-meta";

export const Route = createFileRoute("/_public/faq")({
  head: ({ match }) =>
    pageHead(
      match.context.common["FAQ"],
      match.context.common[
        "Common questions about studying UGM Computer Science, the curriculum, final projects, and academic requirements."
      ],
    ),
  component: FaqPage,
});
