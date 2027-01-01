import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";
import { routeTree } from "./routeTree.gen";
import { focusPagesOnNavigation } from "./ui/page-focus";
import { parseRouterSearch, stringifyRouterSearch } from "./search";

export function getRouter() {
  const queryClient = new QueryClient();
  const router = createRouter({
    routeTree,
    context: { queryClient },
    parseSearch: parseRouterSearch,
    stringifySearch: stringifyRouterSearch,
    // Start loading a page's code and data when a link is hovered or touched,
    // so most of the work is done by the time it is clicked.
    defaultPreload: "intent",
    // Reuse a hover preload when the link is clicked instead of loading the route again.
    // Data freshness stays with React Query's own staleTime in each loader's query.
    defaultPreloadStaleTime: 30_000,
    scrollRestoration: true,
    // Opening a course adds history entries over the same page, so they share its scroll.
    getScrollRestorationKey: ({ state, href }) =>
      state.courseTrail?.scrollKey ?? state.__TSR_key ?? href,
  });
  setupRouterSsrQueryIntegration({ router, queryClient });
  if (typeof document !== "undefined") focusPagesOnNavigation(router);
  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
