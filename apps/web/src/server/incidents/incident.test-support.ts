import type { Incident } from "./capture";

export const emptyIncidentClient = {
  ip: null,
  country: null,
  city: null,
  colo: null,
  userAgent: null,
};

/** Builds a test `Incident` with sensible defaults. */
export function makeIncident(overrides: Partial<Incident> = {}): Incident {
  return {
    method: "GET",
    path: "/exam",
    url: "https://example.test/exam",
    status: 500,
    statusText: null,
    rayId: null,
    durationMs: 0,
    referer: null,
    serverFn: null,
    user: null,
    client: emptyIncidentClient,
    input: null,
    responseBody: null,
    error: null,
    ...overrides,
  };
}
