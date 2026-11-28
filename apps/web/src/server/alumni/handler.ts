import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseStatus } from "@tanstack/react-start/server";
import { parseAlumniDirectory } from "./directory";

export const loadAlumniDirectoryPage = createServerFn({ method: "GET" }).handler(async () => {
  const { env } = await import("cloudflare:workers");
  try {
    const { serverAdapters } = await import("../adapters");
    if (serverAdapters.alumni.outage(getRequest())) throw new Error("Directory outage");
    // Service-binding fetches share Workers Cache with browser requests to this endpoint,
    // so most page loads never reach Strapi. The cached JSON is checked like any other.
    const response = await env.ALUMNI.fetch("https://alumni.internal/api/alumni");
    if (!response.ok) throw new Error("Directory unavailable");
    const data = parseAlumniDirectory(await response.json());
    if (!data) throw new Error("Invalid directory data");
    return data;
  } catch {
    setResponseStatus(503, "Service Unavailable");
    return null;
  }
});
