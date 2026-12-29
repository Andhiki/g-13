import { createCsrfMiddleware, createMiddleware, createStart } from "@tanstack/react-start";
import { ardLinkHeader } from "./agents/ard";
import { applyCachePolicy } from "./cache-policy";
import { isNoIndexEnvironment } from "./seo/head";

const cacheHeaders = createMiddleware().server(async ({ next, request }) => {
  const result = await next();
  applyCachePolicy(request, result.response);
  const { pathname } = new URL(request.url);
  if (
    result.response.ok &&
    result.response.headers.get("content-type")?.includes("text/html") &&
    !pathname.startsWith("/dashboard")
  ) {
    result.response.headers.append("Link", ardLinkHeader);
  }
  if (isNoIndexEnvironment) {
    result.response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  if (import.meta.env.MODE === "local-e2e") {
    result.response.headers.set("Cache-Control", "no-store");
    result.response.headers.delete("CDN-Cache-Control");
  }
  return result;
});

const csrf = createCsrfMiddleware({ filter: (context) => context.handlerType === "serverFn" });

/** An old tab or a bot can ask for a function this build does not have. Start answers that 500. */
const unknownServerFn = createMiddleware().server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Server function info not found")) {
      return new Response("Not Found", { status: 404 });
    }
    throw error;
  }
});

const incidentContext = createMiddleware({ type: "function" }).server(
  async ({ next, serverFnMeta, data }) => {
    const { recordIncidentServerFn } = await import("./server/incidents/capture");
    recordIncidentServerFn({ name: serverFnMeta.name, filename: serverFnMeta.filename }, data);
    return next();
  },
);

export const startInstance = createStart(() => ({
  requestMiddleware: [cacheHeaders, csrf, unknownServerFn],
  functionMiddleware: [incidentContext],
}));
