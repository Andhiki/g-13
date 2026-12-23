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
  "/resources": null,
  "/roadmap": null,
  "/robots.txt": null,
  "/sitemap.xml": null,
} satisfies Record<FileRouteTypes["to"], null>;

// `$name` matches one segment and a trailing `$` matches the rest. A server
// function's ID changes every build, so it is left out of its template.
const dynamicRoutes = [...Object.keys(routes), "/_serverFn/$serverFn"].flatMap((template) =>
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

function safeStringify(value: unknown, limit: number): string {
  if (typeof value === "string") return truncate(value, limit);
  try {
    const serialized = JSON.stringify(value);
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
  const seen = new Set<unknown>();
  let current: unknown = initialCause;
  for (
    let depth = 0;
    depth < MAX_CAUSE_DEPTH && current !== undefined && current !== null;
    depth++
  ) {
    if (seen.has(current)) break;
    seen.add(current);
    if (current instanceof Error) {
      const label = current.name || "Error";
      parts.push(current.message ? `${label}: ${current.message}` : label);
      current = current.cause;
    } else {
      parts.push(safeStringify(current, 256));
      break;
    }
  }
  if (parts.length === 0) return undefined;
  return truncate(parts.join(" -> "), MAX_CAUSE_LENGTH);
}

export function describeError(error: unknown): IncidentError {
  if (error instanceof Error) {
    const name = error.name || "Error";
    const code =
      "code" in error && typeof error.code === "string" && error.code ? `code=${error.code}` : "";
    const rawMessage = error.message || code;
    const cause = describeCauseChain(error.cause);
    return {
      name,
      message: truncate(rawMessage, MAX_MESSAGE_LENGTH),
      stack: truncate(error.stack ?? "", MAX_STACK_LENGTH),
      ...(cause ? { cause } : null),
    };
  }
  return {
    name: "UnknownError",
    message: safeStringify(error, MAX_MESSAGE_LENGTH),
    stack: "",
  };
}

/** Describes the defect behind a failed program, its undeclared failure, or the cause itself. */
function describeUnexpectedError(cause: Cause.Cause<unknown>): IncidentError {
  const defect = Cause.findDefect(cause);
  if (Result.isSuccess(defect)) return describeError(defect.success);
  const failure = Cause.findErrorOption(cause);
  if (Option.isSome(failure)) return describeError(failure.value);
  return describeError(new Error(Cause.pretty(cause)));
}

type IncidentStore = {
  error: IncidentError | null;
  serverFn: IncidentServerFn | null;
  user: IncidentUser | null;
  input: string | null;
};

const scope = new AsyncLocalStorage<IncidentStore>();

/**
 * Records an undeclared or 5xx failure for the response `captureIncidents` is
 * about to see. Outside a captured request, such as in a test, it only logs.
 */
export function recordUnexpectedFailure(cause: Cause.Cause<unknown>): void {
  const store = scope.getStore();
  if (!store) return logUnexpectedFailure(cause);
  store.error ??= describeUnexpectedError(cause);
}

/**
 * Records an error for the current captured request without logging outside a
 * request (for handled 5xx paths such as upstream outages).
 */
export function recordIncidentError(error: unknown): void {
  const store = scope.getStore();
  if (!store) return;
  store.error ??= describeError(error);
}

/** Records the TanStack Start server function metadata and input for the current request. */
export function recordIncidentServerFn(meta: IncidentServerFn, input?: unknown): void {
  const store = scope.getStore();
  if (!store) return;
  store.serverFn ??= meta;
  if (input !== undefined && store.input === null) {
    store.input = safeStringify(input, MAX_BODY_LENGTH);
  }
}

/** Records the signed-in user for the current request, preserving richer fields already captured. */
export function recordIncidentUser(user: IncidentUser): void {
  const store = scope.getStore();
  if (!store) return;
  store.user = {
    id: user.id,
    name: user.name ?? store.user?.name ?? null,
    email: user.email ?? store.user?.email ?? null,
    role: user.role ?? store.user?.role ?? null,
  };
}

function shouldCaptureRequestBody(request: Request): boolean {
  if (request.method === "GET" || request.method === "HEAD" || request.method === "OPTIONS") {
    return false;
  }
  if (!request.body) return false;
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BODY_BYTES) return false;
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (
    contentType.startsWith("image/") ||
    contentType.startsWith("video/") ||
    contentType.startsWith("audio/") ||
    contentType.startsWith("application/octet-stream") ||
    contentType.startsWith("multipart/form-data")
  ) {
    return false;
  }
  return true;
}

type BodySource = {
  readonly body: ReadableStream | null;
  text(): Promise<string>;
};

function cloneRequestSafely(request: Request): BodySource | null {
  try {
    return request.clone();
  } catch {
    return null;
  }
}

function cloneResponseSafely(response: Response): BodySource | null {
  try {
    return response.clone();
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
  const ip = request.headers.get("cf-connecting-ip")?.trim() || forwarded;
  const country = request.headers.get("cf-ipcountry")?.trim() || cfString("country");
  const city = cfString("city");
  const rayColo = rayId?.includes("-") ? (rayId.split("-").at(-1) ?? null) : null;
  const colo = cfString("colo") || rayColo;
  const rawUa = request.headers.get("user-agent")?.trim() || null;
  const userAgent = rawUa ? truncate(rawUa, MAX_USER_AGENT_LENGTH) : null;
  return { ip, country, city, colo, userAgent };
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
  const startedAt = Date.now();
  const bodyClone = shouldCaptureRequestBody(request) ? cloneRequestSafely(request) : null;
  const store: IncidentStore = { error: null, serverFn: null, user: null, input: null };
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
  if (response.status < 500) {
    void bodyClone?.body?.cancel().catch(() => {});
    return response;
  }

  let input = store.input;
  if (input === null) {
    input = await readBodySnippet(bodyClone);
  } else {
    void bodyClone?.body?.cancel().catch(() => {});
  }
  const responseBody = await readBodySnippet(cloneResponseSafely(response));

  const parsedUrl = new URL(request.url);
  const templatePath = routeTemplate(parsedUrl.pathname);
  const path =
    templatePath === "/_serverFn/$serverFn" && store.serverFn
      ? `/_serverFn/${store.serverFn.name}`
      : templatePath;
  const rayId = request.headers.get("cf-ray");
  const rawReferer = request.headers.get("referer")?.trim() || null;

  const incident: Incident = {
    method: request.method,
    path,
    url: truncate(request.url, MAX_URL_LENGTH),
    status: response.status,
    statusText: response.statusText.trim() || null,
    rayId,
    durationMs: Math.max(0, Date.now() - startedAt),
    referer: rawReferer ? truncate(rawReferer, MAX_URL_LENGTH) : null,
    serverFn: store.serverFn,
    user: store.user,
    client: extractClient(request, rayId),
    input,
    responseBody,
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
