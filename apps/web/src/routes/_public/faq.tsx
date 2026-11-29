import { createFileRoute } from "@tanstack/react-router";
import { FaqPage } from "./faq/-components/FaqPage";

export const Route = createFileRoute("/_public/faq")({
  head: ({ match }) => ({
    meta: [
      { title: match.context.common["FAQ"] },
      { property: "og:title", content: match.context.common["FAQ"] },
      {
        name: "description",
        content:
          match.context.common[
            "Common questions about studying UGM Computer Science, the curriculum, final projects, and academic requirements."
          ],
      },
      {
        property: "og:description",
        content:
          match.context.common[
            "Common questions about studying UGM Computer Science, the curriculum, final projects, and academic requirements."
          ],
      },
    ],
  }),
  component: FaqPage,
});
