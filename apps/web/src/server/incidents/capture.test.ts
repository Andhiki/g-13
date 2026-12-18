import { expect, spyOn, test } from "bun:test";
import { Cause, Effect, Exit } from "effect";
import { failureResponse } from "../http-failure";
import { RequesterUnknown } from "../reviews/errors";
import {
  captureIncidents,
  describeError,
  fingerprint,
  recordIncidentError,
  recordIncidentServerFn,
  recordIncidentUser,
  recordUnexpectedFailure,
  routeTemplate,
} from "./capture";
import type { Incident } from "./capture";

const request = (path: string, init?: RequestInit) =>
  new Request(`https://example.test${path}`, init);

const emptyClient = { ip: null, country: null, city: null, colo: null, userAgent: null };

function makeIncident(overrides: Partial<Incident> = {}): Incident {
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
    client: emptyClient,
    input: null,
    responseBody: null,
    error: null,
    ...overrides,
  };
}

/** Runs `captureIncidents` with console output silenced, collecting what it reports. */
async function capture(req: Request, handle: (request: Request) => Response | Promise<Response>) {
  const incidents: Incident[] = [];
  const logged: unknown[] = [];
  const consoleError = spyOn(console, "error").mockImplementation((first: unknown) => {
    logged.push(first);
  });
  try {
    const response = await captureIncidents(req, handle, (incident) => incidents.push(incident));
    return { response, incidents, logged };
  } finally {
    consoleError.mockRestore();
  }
}

test("maps a path to the route that serves it, never its raw segments", () => {
  expect(routeTemplate("/")).toBe("/");
  expect(routeTemplate("/lecturers")).toBe("/lecturers");
  expect(routeTemplate("/lecturers/afiahayati")).toBe("/lecturers/$lecturerId");
  expect(routeTemplate("/lecturers/afiahayati/")).toBe("/lecturers/$lecturerId");
  expect(routeTemplate("/dashboard/lecturer-reviews/")).toBe("/dashboard/lecturer-reviews");
  expect(routeTemplate("/api/auth/callback/github")).toBe("/api/auth/$");
  expect(routeTemplate("/api/auth")).toBe("/$unmatched");
  expect(routeTemplate("/_serverFn/0123456789abcdef")).toBe("/_serverFn/$serverFn");
  expect(routeTemplate("/dashboard/42")).toBe("/$unmatched");
  expect(routeTemplate("/student%40example.test")).toBe("/$unmatched");
});

test("caps the message and stack of a recorded error and unwraps cause chains", () => {
  const root = new Error("D1_ERROR: disk full");
  const error = new TypeError("x".repeat(3000), { cause: root });
  error.stack = "s".repeat(9000);
  const described = describeError(error);
  expect(described.name).toBe("TypeError");
  expect(described.message).toHaveLength(2048);
  expect(described.stack).toHaveLength(8192);
  expect(described.message.endsWith("...[truncated]")).toBe(true);
  expect(described.cause).toBe("Error: D1_ERROR: disk full");
  expect(describeError("plain string")).toEqual({
    name: "UnknownError",
    message: "plain string",
    stack: "",
  });
  expect(describeError(new RequesterUnknown())).toMatchObject({
    name: "RequesterUnknown",
    message: "code=UNAVAILABLE",
  });
});

test("a handled failure becomes one incident carrying error, user, client, URL, and bodies", async () => {
  const defect = new TypeError("no such table: lecturer_reviews");
  const req = request("/lecturers/afiahayati?course=CS101", {
    method: "POST",
    headers: {
      "cf-ray": "8f00000000000000-SIN",
      "cf-connecting-ip": "203.0.113.42",
      "cf-ipcountry": "ID",
      "user-agent": "Mozilla/5.0 TestBrowser",
      referer: "https://example.test/lecturers",
      "content-type": "application/json",
      cookie: "session=secret",
      authorization: "Bearer top-secret",
    },
    body: JSON.stringify({ rating: 5, course: "CS101" }),
  });

  // As in `runHandler`: the program runs on an Effect runtime, then its failure is answered.
  const { response, incidents, logged } = await capture(req, async () => {
    recordIncidentUser({
      id: "user-1",
      name: "Ada Lovelace",
      email: "ada@example.test",
      role: "admin",
    });
    // A later actor-only call (as in `runHandler`) preserves name and email.
    recordIncidentUser({ id: "user-1", role: "admin" });
    const exit = await Effect.runPromiseExit(Effect.die(defect));
    if (Exit.isFailure(exit)) failureResponse(exit.cause, recordUnexpectedFailure);
    return new Response(JSON.stringify({ code: "INTERNAL_ERROR" }), { status: 500 });
  });

  expect(response.status).toBe(500);
  expect(incidents).toHaveLength(1);
  expect(incidents[0]).toMatchObject({
    method: "POST",
    path: "/lecturers/$lecturerId",
    url: "https://example.test/lecturers/afiahayati?course=CS101",
    status: 500,
    rayId: "8f00000000000000-SIN",
    referer: "https://example.test/lecturers",
    user: {
      id: "user-1",
      name: "Ada Lovelace",
      email: "ada@example.test",
      role: "admin",
    },
    client: {
      ip: "203.0.113.42",
      country: "ID",
      city: null,
      colo: "SIN",
      userAgent: "Mozilla/5.0 TestBrowser",
    },
    input: JSON.stringify({ rating: 5, course: "CS101" }),
    responseBody: JSON.stringify({ code: "INTERNAL_ERROR" }),
    error: { name: "TypeError", message: "no such table: lecturer_reviews" },
  });
  expect(logged).toEqual([{ event: "server_error", ...incidents[0] }]);
  expect(JSON.stringify(logged)).not.toContain("session=secret");
  expect(JSON.stringify(logged)).not.toContain("top-secret");
});

test("records server function name, filename, input, and handled 503 error", async () => {
  const req = request("/_serverFn/abcdef123456?payload=1", { method: "GET" });
  const { incidents } = await capture(req, () => {
    recordIncidentServerFn(
      { name: "loadAlumniDirectoryPage", filename: "src/server/alumni/handler.ts" },
      { page: 1 },
    );
    recordIncidentError(new Error("Internal /api/alumni request failed with 502"));
    return new Response("null", { status: 503, statusText: "Service Unavailable" });
  });

  expect(incidents).toHaveLength(1);
  expect(incidents[0]).toMatchObject({
    method: "GET",
    path: "/_serverFn/loadAlumniDirectoryPage",
    url: "https://example.test/_serverFn/abcdef123456?payload=1",
    status: 503,
    statusText: "Service Unavailable",
    serverFn: {
      name: "loadAlumniDirectoryPage",
      filename: "src/server/alumni/handler.ts",
    },
    input: JSON.stringify({ page: 1 }),
    responseBody: "null",
    error: { name: "Error", message: "Internal /api/alumni request failed with 502" },
  });
});

test("the handler receives the request itself, not a copy", async () => {
  const req = request("/exam");
  let received: Request | undefined;
  await capture(req, (handled) => {
    received = handled;
    return new Response("");
  });
  expect(received).toBe(req);
});

test("a 5xx without a recorded failure is still an incident", async () => {
  const { incidents } = await capture(
    request("/"),
    () => new Response("upstream down", { status: 503, statusText: "Service Unavailable" }),
  );
  expect(incidents).toHaveLength(1);
  expect(incidents[0]).toMatchObject({
    method: "GET",
    path: "/",
    url: "https://example.test/",
    status: 503,
    statusText: "Service Unavailable",
    rayId: null,
    referer: null,
    serverFn: null,
    user: null,
    client: emptyClient,
    input: null,
    responseBody: "upstream down",
    error: null,
  });
});

test("a 4xx is not an incident", async () => {
  const { response, incidents, logged } = await capture(
    request("/lecturers/missing"),
    () => new Response("", { status: 404 }),
  );
  expect(response.status).toBe(404);
  expect(incidents).toEqual([]);
  expect(logged).toEqual([]);
});

test("an uncaught throw answers a plain 500 and is reported", async () => {
  const { response, incidents } = await capture(request("/exam"), () => {
    throw new RangeError("boom");
  });
  expect(response.status).toBe(500);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(await response.text()).toBe("Internal Server Error");
  expect(incidents[0]?.error?.name).toBe("RangeError");
});

test("outside a captured request, an unexpected failure is only logged", () => {
  const logged = spyOn(console, "error").mockImplementation(() => {});
  try {
    recordUnexpectedFailure(Cause.die(new Error("cron")));
    expect(logged).toHaveBeenCalledTimes(1);
  } finally {
    logged.mockRestore();
  }
});

test("a fingerprint survives moved lines but not a different cause or server function", () => {
  const incident = (stack: string, path = "/exam"): Incident =>
    makeIncident({
      path,
      rayId: "ignored",
      error: { name: "TypeError", message: "differs per request", stack },
    });
  const at = (line: number) =>
    `TypeError: x\n    at loadExam (src/server/exam/service.ts:${line}:7)\n    at run (src/server/runtime.ts:40:3)`;

  const original = fingerprint(incident(at(12)));
  expect(original).toMatch(/^[a-f0-9]{16}$/);
  expect(fingerprint(incident(at(30)))).toBe(original);
  expect(fingerprint(incident(at(12), "/faq"))).not.toBe(original);
  expect(fingerprint({ ...incident(at(12)), method: "POST" })).not.toBe(original);
  expect(fingerprint(incident(at(12).replace("loadExam", "loadCourses")))).not.toBe(original);
  expect(fingerprint({ ...incident(at(12)), error: null })).not.toBe(original);
  expect(
    fingerprint(makeIncident({ path: "/_serverFn/loadAlumniDirectoryPage", status: 503 })),
  ).not.toBe(
    fingerprint(makeIncident({ path: "/_serverFn/loadLecturerReviewsPage", status: 503 })),
  );
});
