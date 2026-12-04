import { createFileRoute } from "@tanstack/react-router";
import { learningResourcesQueryOptions } from "./resources/-client/queries";
import { ResourcesPage } from "./resources/-components/ResourcesPage";
import { pageHead } from "./-page-meta";

export const Route = createFileRoute("/_public/resources")({
  loader: async ({ context }) => {
    await context.queryClient.fetchQuery(learningResourcesQueryOptions());
  },
  head: ({ match }) =>
    pageHead(
      match.context.common["Helpful Resources"],
      match.context.common[
        "Useful computer science learning, thesis writing, and exam archive resources."
      ],
    ),
  component: ResourcesPage,
});
