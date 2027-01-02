import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
import { Cause, Option, Result } from "effect";
import { IncidentFingerprint } from "@g13/domain/incidents";
import type { FileRouteTypes } from "@/routeTree.gen";
import { logUnexpectedFailure } from "../http-failure";

const MAX_MESSAGE_LENGTH = 2048;
const MAX_STACK_LENGTH = 8192;
const MAX_CAUSE_LENGTH = 1024;
const MAX_URL_LENGTH = 1024;
const MAX_BODY_LENGTH = 1024;
const MAX_REQUEST_BODY_BYTES = 32_768;
const MAX_USER_AGENT_LENGTH = 512;
const MAX_CAUSE_DEPTH = 4;

export type IncidentError = {
  name: string;
  message: string;
  stack: string;
  cause?: string;
};

export type IncidentServerFn = {
  name: string;
  filename: string;
};

export type IncidentUser = {
  id: string;
  name?: string | null;
  email?: string | null;
  role?: string | null;
};

export type IncidentClient = {
  ip: string | null;
  country: string | null;
  city: string | null;
  colo: string | null;
  userAgent: string | null;
};

/**
 * A 5xx the Worker answered, with request, user, client, and error context
 * for debugging in Workers Logs and Discord alerts.
 */
export type Incident = {
  method: string;
  /** Route template such as `/lecturers/$lecturerId`, or `/_serverFn/<name>`. */
  path: string;
  /** Full request URL including path params and query string. */
  url: string;
  status: number;
  statusText: string | null;
  /** Cloudflare's `cf-ray` request ID, searchable in Workers Logs. */
  rayId: string | null;
  /** Request duration in milliseconds. */
  durationMs: number;
  referer: string | null;
  /** The server function that failed, not merely one the page also called. */
  serverFn: IncidentServerFn | null;
  user: IncidentUser | null;
  client: IncidentClient;
  /** Deserialized server function input or raw request body when available. */
  input: string | null;
  /** Response body snippet when the response is a 5xx. */
  responseBody: string | null;
  /** Null when nothing recorded a failure, such as a framework error page. */
  error: IncidentError | null;
};

// Typed against the generated route tree: a route missing here fails typecheck.
const routes = {
  "/": null,
  "/.well-known/ai-catalog.json": null,
  "/.well-known/ard.json": null,
  "/alumni": null,
  "/alumni/all": null,
  "/api/alumni": null,
  "/api/curriculum": null,
  "/api/lecturers": null,
  "/api/syllabus-topics": null,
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
  "/llms-full.txt": null,
  "/llms.txt": null,
  "/privacy": null,
  "/resources": null,
  "/roadmap": null,
  "/robots.txt": null,
  "/sitemap.xml": null,
  "/tebak": null,
} satisfies Record<FileRouteTypes["to"], null>;

const serverFnTemplate = "/_serverFn/$serverFn";

// `$name` matches one segment and a trailing `$` matches the rest. A server
// function's ID changes every build, so it is left out of its template.
const dynamicRoutes = [...Object.keys(routes), serverFnTemplate].flatMap((template) =>
  template.includes("$")
    ? [
        {
          template,
          pattern: new RegExp(
            `^${template.replaceAll(/\$\w+/g, "[^/]+").replace(/\/\$$/, "/.+")}$`,
          ),
        },
      ]
    : [],
);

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

// Values that are valid once or identify a browser. They explain no failure.
const omittedInputKeys = new Set(["turnstileToken", "browserId"]);
const omittedQueryKeys = ["code", "state"];

function leanUrl(value: string): string {
  if (!URL.canParse(value)) return truncate(value, MAX_URL_LENGTH);
  const url = new URL(value);
  for (const key of omittedQueryKeys) url.searchParams.delete(key);
  return truncate(url.href, MAX_URL_LENGTH);
}

function safeStringify(value: unknown, limit: number): string {
  if (typeof value === "string") return truncate(value, limit);
  try {
    const serialized = JSON.stringify(value, (key, entry: unknown) =>
      omittedInputKeys.has(key) ? undefined : entry,
    );
    if (serialized !== undefined) return truncate(serialized, limit);
  } catch {
    // Fall through to String(value) for circular structures or BigInt values.
  }
  try {
    return truncate(String(value), limit);
  } catch {
    return "Unprintable value";
  }
}

function describeCauseChain(initialCause: unknown): string | undefined {
  const parts: string[] = [];
  for (
    let current: unknown = initialCause;
    parts.length < MAX_CAUSE_DEPTH && current !== undefined && current !== null;
  ) {
    if (!(current instanceof Error)) {
      parts.push(safeStringify(current, 256));
      break;
    }
    const label = current.name || "Error";
    parts.push(current.message ? `${label}: ${current.message}` : label);
    current = current.cause;
  }
  return parts.length ? truncate(parts.join(" -> "), MAX_CAUSE_LENGTH) : undefined;
}

export function describeError(error: unknown): IncidentError {
  if (!(error instanceof Error)) {
    return { name: "UnknownError", message: safeStringify(error, MAX_MESSAGE_LENGTH), stack: "" };
  }
  const code =
    "code" in error && typeof error.code === "string" && error.code ? `code=${error.code}` : "";
  const cause = describeCauseChain(error.cause);
  return {
    name: error.name || "Error",
    message: truncate(error.message || code, MAX_MESSAGE_LENGTH),
    stack: truncate(error.stack ?? "", MAX_STACK_LENGTH),
    ...(cause ? { cause } : null),
  };
}

/** The Worker's own endpoint answered 5xx through `env.SELF`, so that request already reports it. */
class RelayedFailure extends Error {
  override readonly name = "RelayedFailure";
}

/** The error for an unsuccessful read of `path` through `env.SELF`. */
export function selfRequestError(path: string, status: number): Error {
  const message = `${path} answered ${status}`;
  return status >= 500 ? new RelayedFailure(message) : new Error(message);
}

type ServerFnCall = { serverFn: IncidentServerFn; input: string | null };

type RequestRecord = {
  failure: { error: IncidentError; call: ServerFnCall | null; relayed: boolean } | null;
  firstCall: ServerFnCall | null;
  user: IncidentUser | null;
  /** Report the request although its response is not a 5xx. */
  forced: boolean;
};

/** `call` is separate per server function, because a page runs its loaders in parallel. */
const scope = new AsyncLocalStorage<{ request: RequestRecord; call: ServerFnCall | null }>();

/**
 * Records an undeclared or 5xx failure for the response `captureIncidents` is
 * about to see. Outside a captured request, such as in a test, it only logs.
 */
export function recordUnexpectedFailure(cause: Cause.Cause<unknown>): void {
  if (!scope.getStore()) return logUnexpectedFailure(cause);
  const defect = Cause.findDefect(cause);
  if (Result.isSuccess(defect)) return recordIncidentError(defect.success);
  const failure = Cause.findErrorOption(cause);
  recordIncidentError(Option.isSome(failure) ? failure.value : new Error(Cause.pretty(cause)));
}

/**
 * Records an error for the current captured request without logging outside a
 * request (for handled 5xx paths such as upstream outages). The first error
 * stays, except that any other error replaces a relayed one.
 */
export function recordIncidentError(error: unknown): void {
  const current = scope.getStore();
  if (!current) return;
  const { request, call } = current;
  const relayed = error instanceof RelayedFailure;
  if (request.failure && (relayed || !request.failure.relayed)) return;
  request.failure = { error: describeError(error), call, relayed };
}

/** Reports the current request even if it does not answer 5xx, such as a failure that redirects. */
export function forceIncident(): void {
  const current = scope.getStore();
  if (current) current.request.forced = true;
}

/** Runs a TanStack Start server function so that errors recorded in it are attributed to it. */
export function runIncidentServerFn<A>(
  serverFn: IncidentServerFn,
  input: unknown,
  run: () => A,
): A {
  const current = scope.getStore();
  if (!current) return run();
  const call = {
    serverFn,
    input: input === undefined ? null : safeStringify(input, MAX_BODY_LENGTH),
  };
  current.request.firstCall ??= call;
  return scope.run({ request: current.request, call }, run);
}

/** Records the signed-in user for the current request, preserving richer fields already captured. */
export function recordIncidentUser(user: IncidentUser): void {
  const request = scope.getStore()?.request;
  if (!request) return;
  request.user = {
    id: user.id,
    name: user.name ?? request.user?.name ?? null,
    email: user.email ?? request.user?.email ?? null,
    role: user.role ?? request.user?.role ?? null,
  };
}

const skippedBodyMethods = new Set(["GET", "HEAD", "OPTIONS"]);
const binaryContentPrefixes = [
  "image/",
  "video/",
  "audio/",
  "application/octet-stream",
  "multipart/form-data",
];

function shouldCaptureRequestBody(request: Request, template: string): boolean {
  if (skippedBodyMethods.has(request.method) || !request.body) return false;
  // `runIncidentServerFn` records this input parsed, without the omitted keys.
  if (template === serverFnTemplate) return false;
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BODY_BYTES) return false;
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  return !binaryContentPrefixes.some((prefix) => contentType.startsWith(prefix));
}

type BodySource = {
  readonly body: ReadableStream | null;
  text(): Promise<string>;
};

function cloneBody(source: Request | Response): BodySource | null {
  try {
    return source.clone();
  } catch {
    return null;
  }
}

async function readBodySnippet(source: BodySource | null): Promise<string | null> {
  if (!source) return null;
  try {
    const text = (await source.text()).trim();
    return text ? truncate(text, MAX_BODY_LENGTH) : null;
  } catch {
    return null;
  }
}

function extractClient(request: Request, rayId: string | null): IncidentClient {
  const cf = (request as Request & { cf?: Record<string, unknown> }).cf;
  const cfString = (key: string): string | null =>
    cf && typeof cf[key] === "string" && cf[key].trim() ? cf[key].trim() : null;
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
  const rayColo = rayId?.includes("-") ? (rayId.split("-").at(-1) ?? null) : null;
  const rawUa = request.headers.get("user-agent")?.trim() || null;
  return {
    ip: request.headers.get("cf-connecting-ip")?.trim() || forwarded,
    country: request.headers.get("cf-ipcountry")?.trim() || cfString("country"),
    city: cfString("city"),
    colo: cfString("colo") || rayColo,
    userAgent: rawUa ? truncate(rawUa, MAX_USER_AGENT_LENGTH) : null,
  };
}

/**
 * Runs `handle`, logs any 5xx it answers as a `server_error` event, and passes
 * the incident to `report` unless another request already reports it. An
 * uncaught throw answers a plain 500.
 */
export async function captureIncidents(
  request: Request,
  handle: () => Response | Promise<Response>,
  report: (incident: Incident) => void,
): Promise<Response> {
  const startedAt = Date.now();
  const template = routeTemplate(new URL(request.url).pathname);
  const bodyClone = shouldCaptureRequestBody(request, template) ? cloneBody(request) : null;
  const record: RequestRecord = { failure: null, firstCall: null, user: null, forced: false };
  const requestScope = { request: record, call: null };
  let response: Response;
  try {
    response = await scope.run(requestScope, handle);
  } catch (error) {
    scope.run(requestScope, () => recordIncidentError(error));
    response = new Response("Internal Server Error", {
      status: 500,
      headers: { "Cache-Control": "no-store" },
    });
  }
  if (response.status < 500 && !record.forced) {
    void bodyClone?.body?.cancel().catch(() => {});
    return response;
  }

  const isServerFnRequest = template === serverFnTemplate;
  const call = record.failure?.call ?? (isServerFnRequest ? record.firstCall : null);
  let input = call?.input ?? null;
  if (input === null) {
    input = await readBodySnippet(bodyClone);
  } else {
    void bodyClone?.body?.cancel().catch(() => {});
  }
  const responseBody = await readBodySnippet(cloneBody(response));

  const path =
    isServerFnRequest && record.firstCall
      ? `/_serverFn/${record.firstCall.serverFn.name}`
      : template;
  const rayId = request.headers.get("cf-ray");
  const rawReferer = request.headers.get("referer")?.trim() || null;

  const incident: Incident = {
    method: request.method,
    path,
    url: leanUrl(request.url),
    status: response.status,
    statusText: response.statusText.trim() || null,
    rayId,
    durationMs: Math.max(0, Date.now() - startedAt),
    referer: rawReferer ? leanUrl(rawReferer) : null,
    serverFn: call?.serverFn ?? null,
    user: record.user,
    client: extractClient(request, rayId),
    input,
    responseBody,
    error: record.failure?.error ?? null,
  };
  console.error({ event: "server_error", ...incident });
  if (!record.failure?.relayed) report(incident);
  return response;
}

/**
 * Hashes the failing server function (or else the method and route), the error
 * name, and the top three stack frames. Bundle hashes and line and column
 * numbers are dropped so a deploy or an unrelated edit keeps the fingerprint.
 */
export function fingerprint({
  method,
  path,
  status,
  serverFn,
  error,
}: Incident): IncidentFingerprint {
  const frames = error?.stack
    .split("\n")
    .filter((line) => /^\s*at\s/.test(line))
    .slice(0, 3)
    .map((line) =>
      line
        .trim()
        .replace(/:\d+:\d+(?=\)?$)/, "")
        .replace(/-[\w-]{8}(?=\.m?js\)?$)/, ""),
    );
  const source = serverFn ? [serverFn.name] : [method, path];
  const key = JSON.stringify([...source, error ? [error.name, frames] : status]);
  return IncidentFingerprint.make(createHash("sha256").update(key).digest("hex").slice(0, 16));
}
