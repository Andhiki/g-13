import { createCsrfMiddleware, createMiddleware, createStart } from "@tanstack/react-start";
import { cachePolicy } from "./cache-policy";

const cacheHeaders = createMiddleware().server(async ({ next, request }) => {
  const result = await next();
  for (const [name, value] of Object.entries(cachePolicy(request, result.response))) {
    result.response.headers.set(name, value);
  }
  if (import.meta.env.MODE === "staging" || import.meta.env.MODE === "local-e2e") {
    result.response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  if (import.meta.env.MODE === "local-e2e") {
    result.response.headers.set("Cache-Control", "no-store");
    result.response.headers.delete("CDN-Cache-Control");
    result.response.headers.set("X-E2E-Revision", import.meta.env.VITE_E2E_REVISION ?? "local");
  }
  return result;
});

const csrf = createCsrfMiddleware({ filter: (context) => context.handlerType === "serverFn" });

const incidentContext = createMiddleware({ type: "function" }).server(
  async ({ next, serverFnMeta, data }) => {
    const { recordIncidentServerFn } = await import("./server/incidents/capture");
    recordIncidentServerFn({ name: serverFnMeta.name, filename: serverFnMeta.filename }, data);
    return next();
  },
);

export const startInstance = createStart(() => ({
  requestMiddleware: [cacheHeaders, csrf],
  functionMiddleware: [incidentContext],
}));
