import { Context, Effect, Exit, Layer, Schema } from "effect";
import { HttpClient } from "effect/http";
import englishEntries from "@dsojevic/profanity-list/en.json";
// oxlint-disable-next-line import/no-namespace -- the CommonJS fallback below needs the whole module object
import * as indonesianBadwords from "indonesian-badwords";
import { truncateTraceText } from "./langfuse";
import type { OmniModerationObservation, OmniResultDetail } from "./langfuse";
import { isRecord, postModerationJson, providerModel } from "./moderation-http";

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

function extractOmniResults(parsed: unknown): OmniResultDetail[] {
  if (!isRecord(parsed) || !Array.isArray(parsed.results)) return [];
  return parsed.results.flatMap((item): OmniResultDetail[] => {
    if (!isRecord(item) || !isRecord(item.categories)) return [];
    const categories = Object.fromEntries(
      Object.entries(item.categories).filter(
        (entry): entry is [string, boolean] => typeof entry[1] === "boolean",
      ),
    );
    const scores = isRecord(item.category_scores)
      ? Object.fromEntries(
          Object.entries(item.category_scores).filter(
            (entry): entry is [string, number] =>
              typeof entry[1] === "number" && Number.isFinite(entry[1]),
          ),
        )
      : undefined;
    return [
      {
        ...(typeof item.flagged === "boolean" ? { flagged: item.flagged } : null),
        categories,
        ...(scores && Object.keys(scores).length > 0 ? { category_scores: scores } : null),
      },
    ];
  });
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
  const texts = [body, ...(displayName ? [displayName] : [])];
  const requestPayload = { model: OMNI_MODEL, input: texts };
  const response = yield* postModerationJson({
    endpoint: OMNI_ENDPOINT,
    apiKey,
    payload: requestPayload,
    timeoutMs: OMNI_TIMEOUT_MS,
  });
  const run = (
    verdict: ReviewScreeningResult,
    extra: Pick<OmniModerationObservation, "output" | "error"> & { model?: string },
  ): OmniModerationRun => ({
    result: verdict,
    observation: {
      model: extra.model ?? OMNI_MODEL,
      input: requestPayload,
      output: extra.output,
      verdict,
      startedAtMs: response.startedAtMs,
      endedAtMs: response.endedAtMs,
      latencyMs: response.latencyMs,
      ...(response.httpStatus !== undefined ? { httpStatus: response.httpStatus } : null),
      ...(extra.error ? { error: extra.error } : null),
    },
  });

  if (!response.ok) {
    return run("unscorable", {
      output: response.rawText !== undefined ? { raw: truncateTraceText(response.rawText) } : null,
      error: response.errorCode,
    });
  }

  const decoded = Schema.decodeUnknownExit(OmniResponse)(response.parsed);
  if (Exit.isFailure(decoded)) {
    return run("unscorable", {
      output: { raw: truncateTraceText(response.rawText) },
      error: "invalid_response_schema",
    });
  }

  const model = providerModel(response.parsed, OMNI_MODEL);
  const results = extractOmniResults(response.parsed);
  if (decoded.value.results.length !== texts.length) {
    return run("unscorable", { model, output: { results }, error: "result_count_mismatch" });
  }

  const verdict: ReviewScreeningResult = decoded.value.results.some(({ categories }) =>
    Object.values(categories).some((flagged) => flagged === true),
  )
    ? "flagged"
    : "clear";
  return run(verdict, { model, output: { results } });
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
