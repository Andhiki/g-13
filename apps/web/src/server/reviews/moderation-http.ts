import { Cause, Clock, Effect } from "effect";
import { HttpClient, HttpClientRequest } from "effect/http";

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function providerModel(parsed: unknown, fallback: string): string {
  return isRecord(parsed) && typeof parsed.model === "string" && parsed.model.trim()
    ? parsed.model.trim()
    : fallback;
}

type ModerationHttpTiming = {
  startedAtMs: number;
  endedAtMs: number;
  latencyMs: number;
};

export type ModerationJsonResult =
  | (ModerationHttpTiming & { ok: true; parsed: unknown; rawText: string; httpStatus: number })
  | (ModerationHttpTiming & {
      ok: false;
      errorCode: string;
      httpStatus?: number;
      rawText?: string;
    });

function parseJsonResponse(
  rawText: string,
  httpStatus: number,
  time: ModerationHttpTiming,
): ModerationJsonResult {
  try {
    return { ok: true, parsed: JSON.parse(rawText), rawText, httpStatus, ...time };
  } catch {
    return { ok: false, errorCode: "invalid_provider_json", httpStatus, rawText, ...time };
  }
}

/**
 * Posts JSON to a moderation provider with bearer auth, timeout, and latency timing.
 * Never fails: missing keys, non-2xx statuses, invalid JSON, timeouts, and network errors
 * become structured failure results with their provider error codes.
 */
export const postModerationJson = Effect.fn("postModerationJson")(function* (options: {
  endpoint: string;
  apiKey: string;
  payload: unknown;
  timeoutMs: number;
}): Effect.fn.Return<ModerationJsonResult, never, HttpClient.HttpClient> {
  const startedAtMs = yield* Clock.currentTimeMillis;
  const timing = (endedAtMs: number): ModerationHttpTiming => ({
    startedAtMs,
    endedAtMs,
    latencyMs: Math.max(0, endedAtMs - startedAtMs),
  });
  const trimmedKey = options.apiKey.trim();
  if (!trimmedKey) {
    return { ok: false, errorCode: "missing_api_key", ...timing(yield* Clock.currentTimeMillis) };
  }

  const client = yield* HttpClient.HttpClient;
  const request = HttpClientRequest.post(options.endpoint).pipe(
    HttpClientRequest.bearerToken(trimmedKey),
    HttpClientRequest.bodyJsonUnsafe(options.payload),
  );

  return yield* Effect.gen(function* () {
    const response = yield* client.execute(request);
    const ok = response.status >= 200 && response.status < 300;
    // A failed status keeps its code even when the error body can't be read.
    const rawText = ok
      ? yield* response.text
      : yield* response.text.pipe(Effect.orElseSucceed(() => ""));
    const time = timing(yield* Clock.currentTimeMillis);
    if (!ok) {
      return {
        ok: false,
        errorCode: `http_${response.status}`,
        httpStatus: response.status,
        rawText,
        ...time,
      } satisfies ModerationJsonResult;
    }
    return parseJsonResponse(rawText, response.status, time);
  }).pipe(
    Effect.timeout(options.timeoutMs),
    Effect.catch((error) =>
      Effect.map(Clock.currentTimeMillis, (endedAtMs): ModerationJsonResult => ({
        ok: false,
        errorCode: Cause.isTimeoutError(error)
          ? "timeout"
          : error.reason._tag === "DecodeError" || error.reason._tag === "EmptyBodyError"
            ? "invalid_provider_json"
            : "fetch_failed",
        ...timing(endedAtMs),
      })),
    ),
  );
});
