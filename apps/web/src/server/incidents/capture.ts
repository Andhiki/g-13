import { AsyncLocalStorage } from "node:async_hooks";
import { Cause, Option, Result } from "effect";
import { IncidentFingerprint } from "@g13/domain/incidents";
import type { FileRouteTypes } from "@/routeTree.gen";
import { logUnexpectedFailure } from "../http-failure";

/** Keeps one report bounded. Discord caps an embed description at 4,096 characters. */
const MAX_MESSAGE_LENGTH = 2_048;
const MAX_STACK_LENGTH = 8_192;

/** The failure behind a 5xx: what the server function or the throw carried. */
export type IncidentError = { name: string; message: string; stack: string };

/**
 * A 5xx the Worker answered. Carries no header, cookie, body, query string, or
 * raw URL; a message or stack may still quote what the failing code put in it.
 */
export type Incident = {
  method: string;
  /** Route template such as `/lecturers/$lecturerId`. */
  path: string;
  status: number;
  /** Cloudflare's request ID (`cf-ray`), searchable in Workers Logs. */
  rayId: string | null;
  /** Null when the 5xx came without a recorded failure, such as a framework error page. */
  error: IncidentError | null;
};

// Every route the router serves. Typed against the generated route tree, so a
// new route that is missing here fails typecheck instead of going unreported.
const routes = {
  "/": null,
  "/alumni": null,
  "/alumni/all": null,
  "/api/alumni": null,
  "/api/auth/$": null,
  "/dashboard": null,
  "/dashboard/announcements": null,
  "/dashboard/courses": null,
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

// A server function's ID changes with every build, so it is never part of the
// template: a failure that survives a deploy keeps its fingerprint.
const templates = [...Object.keys(routes), "/_serverFn/$serverFn"]
  .map((template) => template.split("/").filter(Boolean))
  .sort(
    (a, b) =>
      a.filter((segment) => segment.startsWith("$")).length -
      b.filter((segment) => segment.startsWith("$")).length,
  );

function matches(template: string[], segments: string[]): boolean {
  const splat = template.at(-1) === "$";
  const fixed = splat ? template.slice(0, -1) : template;
  if (splat ? segments.length <= fixed.length : segments.length !== fixed.length) return false;
  return fixed.every((part, index) => part.startsWith("$") || part === segments[index]);
}

/**
 * The route template a path belongs to. Anything the router does not serve is
 * `/$unmatched`, so an unexpected path never carries its raw segments.
 */
export function routeTemplate(pathname: string): string {
  const segments = pathname.split("/").filter(Boolean);
  const template = templates.find((candidate) => matches(candidate, segments));
  return template ? `/${template.join("/")}` : "/$unmatched";
}

function truncate(value: string, limit: number): string {
  if (value.length <= limit) return value;
  const marker = "...[truncated]";
  return value.slice(0, limit - marker.length) + marker;
}

function describeThrownValue(value: unknown): string {
  try {
    return String(value);
  } catch {
    return "Unprintable thrown value";
  }
}

/** What a report shows of a thrown value, capped. */
export function describeError(error: unknown): IncidentError {
  return {
    name: error instanceof Error ? error.name || "Error" : "UnknownError",
    message: truncate(
      error instanceof Error ? error.message : describeThrownValue(error),
      MAX_MESSAGE_LENGTH,
    ),
    stack: truncate(error instanceof Error ? (error.stack ?? "") : "", MAX_STACK_LENGTH),
  };
}

/**
 * The error an undeclared failure carries. A defect keeps its own stack; an
 * interrupted or empty program has none, so its cause description stands in.
 */
export function unexpectedError(cause: Cause.Cause<unknown>): unknown {
  const defect = Cause.findDefect(cause);
  if (Result.isSuccess(defect)) return defect.success;
  const failure = Cause.findErrorOption(cause);
  if (Option.isSome(failure)) return failure.value;
  return new Error(Cause.pretty(cause));
}

/** The request being captured; the first failure recorded in it wins. */
const scope = new AsyncLocalStorage<{ error: IncidentError | null }>();

/**
 * Records a failure no server function declared, for the 500 the Worker is
 * about to answer. Outside a captured request, such as in a test, it only logs.
 */
export function recordUnexpectedFailure(cause: Cause.Cause<unknown>): void {
  const store = scope.getStore();
  if (!store) return logUnexpectedFailure(cause);
  store.error ??= describeError(unexpectedError(cause));
}

/**
 * Runs `handle` and turns a 5xx it answers into an incident: logged as one
 * `server_error` event for Workers Logs, then handed to `report`. An uncaught
 * throw answers a plain 500 instead of a stack trace. A 4xx is not an incident.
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
 * Identifies a root cause: method, route, and the error name with the first
 * three stack frames, line and column dropped so an edit elsewhere in the file
 * keeps it. A 5xx without an error uses its status instead.
 */
export async function fingerprint({
  method,
  path,
  status,
  error,
}: Incident): Promise<IncidentFingerprint> {
  const frames = error?.stack
    .split("\n")
    .filter((line) => /^\s*at\s/.test(line))
    .slice(0, 3)
    .map((line) => line.trim().replace(/:\d+:\d+(?=\)?$)/, ""));
  const key = JSON.stringify([method, path, error ? [error.name, frames] : status]);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  return IncidentFingerprint.make(
    Array.from(new Uint8Array(digest).slice(0, 8), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join(""),
  );
}
