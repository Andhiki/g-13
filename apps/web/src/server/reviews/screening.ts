import { Cause, Clock, Context, Effect, Exit, Layer, Schema } from "effect";
import { HttpClient, HttpClientRequest } from "effect/http";
import englishEntries from "@dsojevic/profanity-list/en.json";
// oxlint-disable-next-line import/no-namespace -- the CommonJS fallback below needs the whole module object
import * as indonesianBadwords from "indonesian-badwords";
import { truncateTraceText } from "./langfuse";
import type { OmniModerationObservation, OmniResultDetail } from "./langfuse";

export const OMNI_MODEL = "omni-moderation-latest";
const OMNI_ENDPOINT = "https://api.openai.com/v1/moderations";
const OMNI_TIMEOUT_MS = 5000;

export type ReviewScreeningResult = "clear" | "flagged" | "unscorable";

/** What screening found, by cause: contact details, a moderation flag, profanity, or no score. */
export type ReviewScreeningOutcome =
  "clear" | "contact-details" | "moderation" | "profanity" | "unscorable";

export type ReviewScreeningInput = {
  body: string;
  displayName?: string;
};

export type OmniModerationRun = {
  result: ReviewScreeningResult;
  observation?: OmniModerationObservation;
};

export type ReviewTextScreeningRun = {
  outcome: ReviewScreeningOutcome;
  omni?: OmniModerationObservation;
};

const OmniResponse = Schema.Struct({
  results: Schema.Array(
    Schema.Struct({
      categories: Schema.Struct({
        harassment: Schema.Boolean,
        "harassment/threatening": Schema.Boolean,
        hate: Schema.Boolean,
        "hate/threatening": Schema.Boolean,
      }),
    }),
  ),
});
const urlOrEmail = /\b(?:https?:\/\/|www\.)\S+|\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/i;
const standaloneComputingDegree =
  /(?<![\p{L}\p{N}.-])s\.kom(?![\p{L}\p{N}/?#-]|\.[\p{L}\p{N}]|:\d)/giu;
const bareDomain =
  /(?<![\p{L}\p{N}-])(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?\.)+(?:\p{L}{2,63}|xn--[a-z0-9-]{2,59})(?![\p{L}\p{N}-])/iu;
const indonesianPhone =
  /(?<![\p{L}\p{N}])(?:0|\+?62)[ .-]*[2-9](?:[ .()-]*\d){7,11}(?![ .()-]*\d)/u;

const englishWords = englishEntries
  .filter((entry) => entry.tags?.includes("general") && entry.severity >= 2)
  .flatMap((entry) => entry.match.replaceAll("*", "").split("|"));

// Bun's CommonJS interop leaves this package's ESM facade empty, so Bun falls back to
// require. Vite's dev runner has no require, so everything else uses the import.
// oxlint-disable-next-line typescript/no-unsafe-assignment -- require() returns any; it loads the package the import types
const indonesian: typeof indonesianBadwords = indonesianBadwords.Badwords
  ? indonesianBadwords
  : // oxlint-disable-next-line typescript/no-require-imports -- see the comment above
    require("indonesian-badwords");
const profanity = new indonesian.Badwords({
  dictionary: [...indonesian.dictionary, ...englishWords],
  mode: "word",
});

function hasContactDetails({ body, displayName }: ReviewScreeningInput): boolean {
  return [body, displayName ?? ""].some(
    (text) =>
      urlOrEmail.test(text) ||
      bareDomain.test(text.replaceAll(standaloneComputingDegree, " ")) ||
      indonesianPhone.test(text),
  );
}

/** Whether a single piece of text trips the shared profanity dictionary. */
export function hasReviewProfanity(text: string): boolean {
  return profanity.flag(text);
}

function hasProfanity({ body, displayName }: ReviewScreeningInput): boolean {
  return [body, displayName ?? ""].some(hasReviewProfanity);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function extractOmniResults(parsed: unknown): OmniResultDetail[] {
  if (!isRecord(parsed) || !Array.isArray(parsed.results)) return [];
  const details: OmniResultDetail[] = [];
  for (const item of parsed.results) {
    if (!isRecord(item) || !isRecord(item.categories)) continue;
    const categories: Record<string, boolean> = {};
    for (const [key, value] of Object.entries(item.categories)) {
      if (typeof value === "boolean") categories[key] = value;
    }
    let categoryScores: Record<string, number> | undefined;
    if (isRecord(item.category_scores)) {
      const scores: Record<string, number> = {};
      for (const [key, value] of Object.entries(item.category_scores)) {
        if (typeof value === "number" && Number.isFinite(value)) scores[key] = value;
      }
      if (Object.keys(scores).length > 0) categoryScores = scores;
    }
    details.push({
      ...(typeof item.flagged === "boolean" ? { flagged: item.flagged } : null),
      categories,
      ...(categoryScores ? { category_scores: categoryScores } : null),
    });
  }
  return details;
}

function parseOmniJsonResult(
  rawText: string,
  textsLength: number,
  requestPayload: { model: string; input: string[] },
  httpStatus: number,
  startedAtMs: number,
  endedAtMs: number,
): OmniModerationRun {
  const latencyMs = Math.max(0, endedAtMs - startedAtMs);
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      result: "unscorable",
      observation: {
        model: OMNI_MODEL,
        input: requestPayload,
        output: { raw: truncateTraceText(rawText) },
        verdict: "unscorable",
        startedAtMs,
        endedAtMs,
        latencyMs,
        httpStatus,
        error: "invalid_provider_json",
      },
    };
  }

  const decoded = Schema.decodeUnknownExit(OmniResponse)(parsed);
  if (Exit.isFailure(decoded)) {
    return {
      result: "unscorable",
      observation: {
        model: OMNI_MODEL,
        input: requestPayload,
        output: { raw: truncateTraceText(rawText) },
        verdict: "unscorable",
        startedAtMs,
        endedAtMs,
        latencyMs,
        httpStatus,
        error: "invalid_response_schema",
      },
    };
  }

  const model =
    isRecord(parsed) && typeof parsed.model === "string" && parsed.model.trim()
      ? parsed.model.trim()
      : OMNI_MODEL;
  const extractedResults = extractOmniResults(parsed);
  if (decoded.value.results.length !== textsLength) {
    return {
      result: "unscorable",
      observation: {
        model,
        input: requestPayload,
        output: { results: extractedResults },
        verdict: "unscorable",
        startedAtMs,
        endedAtMs,
        latencyMs,
        httpStatus,
        error: "result_count_mismatch",
      },
    };
  }

  const verdict: ReviewScreeningResult = decoded.value.results.some(({ categories }) =>
    Object.values(categories).some((flagged) => flagged === true),
  )
    ? "flagged"
    : "clear";

  return {
    result: verdict,
    observation: {
      model,
      input: requestPayload,
      output: { results: extractedResults },
      verdict,
      startedAtMs,
      endedAtMs,
      latencyMs,
      httpStatus,
    },
  };
}

/**
 * Classifies the body and chosen name with OpenAI Omni moderation and captures
 * trace metadata for Langfuse. Fails closed: a missing key, an error status, a
 * timeout or a malformed response is unscorable.
 */
export const classifyWithOmniDetailed = Effect.fn("classifyWithOmniDetailed")(function* (
  { body, displayName }: ReviewScreeningInput,
  apiKey: string,
): Effect.fn.Return<OmniModerationRun, never, HttpClient.HttpClient> {
  const startedAtMs = yield* Clock.currentTimeMillis;
  const texts = [body, ...(displayName ? [displayName] : [])];
  const requestPayload = { model: OMNI_MODEL, input: texts };
  const trimmedKey = apiKey.trim();

  if (!trimmedKey) {
    const endedAtMs = yield* Clock.currentTimeMillis;
    return {
      result: "unscorable",
      observation: {
        model: OMNI_MODEL,
        input: requestPayload,
        output: null,
        verdict: "unscorable",
        startedAtMs,
        endedAtMs,
        latencyMs: Math.max(0, endedAtMs - startedAtMs),
        error: "missing_api_key",
      },
    };
  }

  const client = yield* HttpClient.HttpClient;
  const request = HttpClientRequest.post(OMNI_ENDPOINT).pipe(
    HttpClientRequest.bearerToken(trimmedKey),
    HttpClientRequest.bodyJsonUnsafe(requestPayload),
  );

  return yield* Effect.gen(function* () {
    const response = yield* client.execute(request);
    const ok = response.status >= 200 && response.status < 300;
    // A failed status keeps its code even when the error body can't be read.
    const rawText = ok
      ? yield* response.text
      : yield* response.text.pipe(Effect.orElseSucceed(() => ""));
    const endedAtMs = yield* Clock.currentTimeMillis;
    if (!ok) {
      return {
        result: "unscorable",
        observation: {
          model: OMNI_MODEL,
          input: requestPayload,
          output: { raw: truncateTraceText(rawText) },
          verdict: "unscorable",
          startedAtMs,
          endedAtMs,
          latencyMs: Math.max(0, endedAtMs - startedAtMs),
          httpStatus: response.status,
          error: `http_${response.status}`,
        },
      } satisfies OmniModerationRun;
    }
    return parseOmniJsonResult(
      rawText,
      texts.length,
      requestPayload,
      response.status,
      startedAtMs,
      endedAtMs,
    );
  }).pipe(
    Effect.timeout(OMNI_TIMEOUT_MS),
    Effect.catch((error) =>
      Effect.gen(function* () {
        const endedAtMs = yield* Clock.currentTimeMillis;
        return {
          result: "unscorable",
          observation: {
            model: OMNI_MODEL,
            input: requestPayload,
            output: null,
            verdict: "unscorable",
            startedAtMs,
            endedAtMs,
            latencyMs: Math.max(0, endedAtMs - startedAtMs),
            error: Cause.isTimeoutError(error) ? "timeout" : "fetch_failed",
          },
        } satisfies OmniModerationRun;
      }),
    ),
  );
});

/**
 * Classifies the body and chosen name with OpenAI Omni moderation. Only the
 * harassment and hate categories count. Fails closed: a missing key, an error
 * status, a timeout or a malformed response is unscorable.
 */
export const classifyWithOmni = Effect.fn("classifyWithOmni")(function* (
  input: ReviewScreeningInput,
  apiKey: string,
) {
  return (yield* classifyWithOmniDetailed(input, apiKey)).result;
});

/** Text moderation for review bodies and chosen names. */
export class OmniModeration extends Context.Service<
  OmniModeration,
  {
    classify(input: ReviewScreeningInput): Effect.Effect<ReviewScreeningResult>;
    classifyDetailed?(input: ReviewScreeningInput): Effect.Effect<OmniModerationRun>;
  }
>()("g13/reviews/OmniModeration") {
  /** Omni with the API key read on each use. Needs `HttpClient`. */
  static readonly layer = (apiKey: () => string) =>
    Layer.effect(
      OmniModeration,
      Effect.gen(function* () {
        const client = yield* HttpClient.HttpClient;
        const runDetailed = (input: ReviewScreeningInput) =>
          classifyWithOmniDetailed(input, apiKey()).pipe(
            Effect.provideService(HttpClient.HttpClient, client),
          );
        return OmniModeration.of({
          classify: (input) => runDetailed(input).pipe(Effect.map((run) => run.result)),
          classifyDetailed: runDetailed,
        });
      }),
    );
}

/** Screens review text and returns both the outcome and any Omni observation. */
export const screenReviewTextDetailed = Effect.fn("screenReviewTextDetailed")(function* (
  input: ReviewScreeningInput,
): Effect.fn.Return<ReviewTextScreeningRun, never, OmniModeration> {
  if (hasContactDetails(input)) {
    return { outcome: "contact-details" };
  }
  const omni = yield* OmniModeration;
  const run = omni.classifyDetailed
    ? yield* omni.classifyDetailed(input)
    : { result: yield* omni.classify(input) };
  if (run.result === "flagged") {
    return { outcome: "moderation", omni: run.observation };
  }
  if (run.result === "unscorable") {
    return { outcome: "unscorable", omni: run.observation };
  }
  return { outcome: hasProfanity(input) ? "profanity" : "clear", omni: run.observation };
});

/** Screens review text: contact details first, then Omni, then the profanity dictionary. */
export const screenReviewText = Effect.fn("screenReviewText")(function* (
  input: ReviewScreeningInput,
) {
  return (yield* screenReviewTextDetailed(input)).outcome;
});
