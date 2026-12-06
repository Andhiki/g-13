import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
import { Cause, Option, Result } from "effect";
import { IncidentFingerprint } from "@g13/domain/incidents";
import type { FileRouteTypes } from "@/routeTree.gen";
import { logUnexpectedFailure } from "../http-failure";

const MAX_MESSAGE_LENGTH = 2_048;
const MAX_STACK_LENGTH = 8_192;

export type IncidentError = { name: string; message: string; stack: string };

/**
 * A 5xx the Worker answered. It never holds a header, cookie, body, query
 * string, or raw URL, but the error message or stack may quote request data.
 */
export type Incident = {
  method: string;
  /** Route template such as `/lecturers/$lecturerId`. */
  path: string;
  status: number;
  /** Cloudflare's `cf-ray` request ID, searchable in Workers Logs. */
  rayId: string | null;
  /** Null when nothing recorded a failure, such as a framework error page. */
  error: IncidentError | null;
};

// Typed against the generated route tree: a route missing here fails typecheck.
const routes = {
  "/": null,
  "/alumni": null,
  "/alumni/all": null,
  "/api/alumni": null,
  "/api/curriculum": null,
  "/api/auth/$": null,
  "/dashboard": null,
  "/dashboard/announcements": null,
  "/dashboard/courses": null,
  "/dashboard/curriculum": null,
  "/dashboard/lecturer-reviews": null,
  "/dashboard/lecturers": null,
  "/dashboard/login": null,
  "/dashboard/notifications": null,
  "/dashboard/resources": null,
  "/dashboard/users": null,
  "/exam": null,
  "/faq": null,
  "/lecturers": null,
  "/lecturers/$lecturerId": null,
  "/resources": null,
  "/roadmap": null,
} satisfies Record<FileRouteTypes["to"], null>;

// `$name` matches one segment and a trailing `$` matches the rest. A server
// function's ID changes every build, so it is left out of its template.
const dynamicRoutes = [...Object.keys(routes), "/_serverFn/$serverFn"]
  .filter((template) => template.includes("$"))
  .map((template) => ({
    template,
    pattern: new RegExp(`^${template.replaceAll(/\$\w+/g, "[^/]+").replace(/\/\$$/, "/.+")}$`),
  }));

/** The route template a path belongs to, or `/$unmatched` for a path no route serves. */
export function routeTemplate(pathname: string): string {
  const path = `/${pathname.split("/").filter(Boolean).join("/")}`;
  if (Object.hasOwn(routes, path)) return path;
  return dynamicRoutes.find(({ pattern }) => pattern.test(path))?.template ?? "/$unmatched";
}

function truncate(value: string, limit: number): string {
  if (value.length <= limit) return value;
  const marker = "...[truncated]";
  return value.slice(0, limit - marker.length) + marker;
}

export function describeError(error: unknown): IncidentError {
  if (error instanceof Error) {
    return {
      name: error.name || "Error",
      message: truncate(error.message, MAX_MESSAGE_LENGTH),
      stack: truncate(error.stack ?? "", MAX_STACK_LENGTH),
    };
  }
  let message: string;
  try {
    message = String(error);
  } catch {
    message = "Unprintable thrown value";
  }
  return { name: "UnknownError", message: truncate(message, MAX_MESSAGE_LENGTH), stack: "" };
}

/** The defect behind a failed program, its undeclared failure, or a description of the cause. */
export function unexpectedError(cause: Cause.Cause<unknown>): unknown {
  const defect = Cause.findDefect(cause);
  if (Result.isSuccess(defect)) return defect.success;
  const failure = Cause.findErrorOption(cause);
  if (Option.isSome(failure)) return failure.value;
  return new Error(Cause.pretty(cause));
}

const scope = new AsyncLocalStorage<{ error: IncidentError | null }>();

/**
 * Records an undeclared failure for the 500 `captureIncidents` is about to see.
 * Outside a captured request, such as in a test, it only logs.
 */
export function recordUnexpectedFailure(cause: Cause.Cause<unknown>): void {
  const store = scope.getStore();
  if (!store) return logUnexpectedFailure(cause);
  store.error ??= describeError(unexpectedError(cause));
}

/**
 * Runs `handle`, logs any 5xx it answers as a `server_error` event, and passes
 * the incident to `report`. An uncaught throw answers a plain 500.
 */
export async function captureIncidents(
  request: Request,
  handle: (request: Request) => Response | Promise<Response>,
  report: (incident: Incident) => void,
): Promise<Response> {
  const store: { error: IncidentError | null } = { error: null };
  let response: Response;
  try {
    response = await scope.run(store, () => handle(request));
  } catch (error) {
    store.error ??= describeError(error);
    response = new Response("Internal Server Error", {
      status: 500,
      headers: { "Cache-Control": "no-store" },
    });
  }
  if (response.status < 500) return response;

  const incident: Incident = {
    method: request.method,
    path: routeTemplate(new URL(request.url).pathname),
    status: response.status,
    rayId: request.headers.get("cf-ray"),
    error: store.error,
  };
  console.error({ event: "server_error", ...incident });
  report(incident);
  return response;
}

/**
 * Hashes method, route, error name, and the top three stack frames. Line and
 * column numbers are dropped so an unrelated edit keeps the fingerprint.
 */
export function fingerprint({ method, path, status, error }: Incident): IncidentFingerprint {
  const frames = error?.stack
    .split("\n")
    .filter((line) => /^\s*at\s/.test(line))
    .slice(0, 3)
    .map((line) => line.trim().replace(/:\d+:\d+(?=\)?$)/, ""));
  const key = JSON.stringify([method, path, error ? [error.name, frames] : status]);
  return IncidentFingerprint.make(createHash("sha256").update(key).digest("hex").slice(0, 16));
}
