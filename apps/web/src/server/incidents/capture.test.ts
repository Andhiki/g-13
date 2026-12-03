import { expect, spyOn, test } from "bun:test";
import { Cause, Effect, Exit } from "effect";
import { failureResponse } from "../http-failure";
import {
  captureIncidents,
  describeError,
  fingerprint,
  recordUnexpectedFailure,
  routeTemplate,
  type Incident,
} from "./capture";

const request = (path: string, init?: RequestInit) =>
  new Request(`https://example.test${path}`, init);

/** Runs `captureIncidents` with console output silenced, collecting what it reports. */
async function capture(req: Request, handle: (request: Request) => Response | Promise<Response>) {
  const incidents: Incident[] = [];
  const logged = spyOn(console, "error").mockImplementation(() => {});
  try {
    const response = await captureIncidents(req, handle, (incident) => incidents.push(incident));
    return { response, incidents, logged: logged.mock.calls.map(([first]) => first) };
  } finally {
    logged.mockRestore();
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

test("caps the message and stack of a recorded error", () => {
  const error = new TypeError("x".repeat(3_000));
  error.stack = "s".repeat(9_000);
  const described = describeError(error);
  expect(described.name).toBe("TypeError");
  expect(described.message).toHaveLength(2_048);
  expect(described.stack).toHaveLength(8_192);
  expect(described.message.endsWith("...[truncated]")).toBe(true);
  expect(describeError("plain string")).toEqual({
    name: "UnknownError",
    message: "plain string",
    stack: "",
  });
});

test("a handled failure becomes one incident carrying its error", async () => {
  const defect = new TypeError("no such table: lecturer_reviews");
  const req = request("/lecturers/afiahayati?course=CS101", {
    method: "POST",
    headers: { "cf-ray": "8f00000000000000-SIN", cookie: "session=secret" },
  });

  // As in `runHandler`: the program runs on an Effect runtime, then its failure is answered.
  const { response, incidents, logged } = await capture(req, async () => {
    const exit = await Effect.runPromiseExit(Effect.die(defect));
    if (Exit.isFailure(exit)) failureResponse(exit.cause, recordUnexpectedFailure);
    return new Response("{}", { status: 500 });
  });

  expect(response.status).toBe(500);
  expect(incidents).toHaveLength(1);
  expect(incidents[0]).toMatchObject({
    method: "POST",
    path: "/lecturers/$lecturerId",
    status: 500,
    rayId: "8f00000000000000-SIN",
    error: { name: "TypeError", message: "no such table: lecturer_reviews" },
  });
  expect(logged).toEqual([{ event: "server_error", ...incidents[0] }]);
  expect(JSON.stringify(logged)).not.toContain("session=secret");
  expect(JSON.stringify(logged)).not.toContain("CS101");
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
  const { incidents } = await capture(request("/"), () => new Response("", { status: 503 }));
  expect(incidents).toEqual([{ method: "GET", path: "/", status: 503, rayId: null, error: null }]);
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

test("a fingerprint survives moved lines but not a different cause", () => {
  const incident = (stack: string, path = "/exam"): Incident => ({
    method: "GET",
    path,
    status: 500,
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
});
