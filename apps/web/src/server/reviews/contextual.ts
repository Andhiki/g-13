import { Cause, Context, Effect, Layer } from "effect";
import { HttpClient, HttpClientRequest } from "effect/http";
import type { ReviewScreeningInput } from "./screening";

export const GROQ_MODEL = "qwen/qwen3.8-27b";
export const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";

export type ModerationDecision = "clear" | "flag" | "uncertain";
export type ModelStatus = "ok" | "request_error" | "validation_error" | "not_run";
export type ModerationInput = { body: string; displayName?: string };

export type ModelClassification = {
  status: ModelStatus;
  reviewDecision: ModerationDecision | null;
  chosenNameDecision: ModerationDecision | null;
  errorCode?: string;
};

/** What contextual screening found. `contextual` maps to the pending reason. */
export type ReviewContextualResult = "clear" | "contextual" | "unscorable";

const decisions = ["clear", "flag", "uncertain"] as const;

export const MODERATION_SYSTEM_PROMPT = `Classify lecturer-review content for personal abuse, not for disagreement or poor ratings.
Flag a field only when its text directly insults, degrades, threatens, or attacks a person. Ordinary criticism of teaching, grading, course organization, or pace is clear. A quoted personal attack remains flag even when reported as speech. A literal or academic mention of a taboo word is clear when the text is discussing the word rather than using it to attack someone.
Classify the review and chosen display name independently. If chosen_display_name is null, return null for chosen_name.
Return strict JSON with review and chosen_name only. Each present field must be clear, flag, or uncertain.

Examples:
Input: {"review":"Penilaian ini tidak adil dan materinya kurang terstruktur.","chosen_display_name":"Mahasiswa"}
Output: {"review":"clear","chosen_name":"clear"}
Input: {"review":"Kamu pengajar yang payah.","chosen_display_name":"DosenBobrok"}
Output: {"review":"flag","chosen_name":"flag"}
Input: {"review":"Kata 'anjing' muncul dalam kutipan kamus.","chosen_display_name":null}
Output: {"review":"clear","chosen_name":null}`;

const responseSchema = {
  type: "object",
  properties: {
    review: { type: "string", enum: decisions },
    chosen_name: { type: ["string", "null"], enum: [...decisions, null] },
  },
  required: ["review", "chosen_name"],
  additionalProperties: false,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDecision(value: unknown): value is ModerationDecision {
  return decisions.some((decision) => decision === value);
}

function invalidModelOutput(content: unknown, errorCode: string): ModelClassification {
  const output = isRecord(content) ? content : {};
  return {
    status: "validation_error",
    reviewDecision: isDecision(output.review) ? output.review : null,
    chosenNameDecision: isDecision(output.chosen_name) ? output.chosen_name : null,
    errorCode,
  };
}

function requestError(errorCode: string): ModelClassification {
  return { status: "request_error", reviewDecision: null, chosenNameDecision: null, errorCode };
}

/**
 * Sends the review and chosen name to Groq in one strict-JSON request.
 * Callers choose the timeout: the submission path uses 5 seconds, the
 * offline evaluation keeps the pilot's 10. Never fails: request problems are
 * `request_error` and malformed output is `validation_error`, each with a code.
 */
export const classifyWithGroq = Effect.fn("classifyWithGroq")(function* (
  input: ModerationInput,
  apiKey: string,
  options: { timeoutMs: number },
) {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) return requestError("missing_api_key");

  const request = HttpClientRequest.post(GROQ_ENDPOINT).pipe(
    HttpClientRequest.bearerToken(trimmedKey),
    HttpClientRequest.bodyJsonUnsafe({
      model: GROQ_MODEL,
      temperature: 0,
      max_completion_tokens: 512,
      messages: [
        { role: "system", content: MODERATION_SYSTEM_PROMPT },
        {
          role: "user",
          content: JSON.stringify({
            review: input.body,
            chosen_display_name: input.displayName ?? null,
          }),
        },
      ],
      response_format: {
        type: "json_schema",
        json_schema: { name: "lecturer_review_moderation", strict: true, schema: responseSchema },
      },
    }),
  );
  const client = yield* HttpClient.HttpClient;
  return yield* Effect.gen(function* () {
    const response = yield* client.execute(request);
    if (response.status < 200 || response.status >= 300) {
      return requestError(`http_${response.status}`);
    }
    return parseGroqEnvelope(yield* response.json, input);
  }).pipe(
    Effect.timeout(options.timeoutMs),
    Effect.catch((error) =>
      Effect.succeed(
        requestError(
          Cause.isTimeoutError(error)
            ? "timeout"
            : error.reason._tag === "DecodeError" || error.reason._tag === "EmptyBodyError"
              ? "invalid_provider_json"
              : "fetch_failed",
        ),
      ),
    ),
  );
});

/** Validates Groq's chat completion envelope and the model's strict-JSON answer. */
function parseGroqEnvelope(envelope: unknown, input: ModerationInput): ModelClassification {
  if (!isRecord(envelope)) return invalidModelOutput(null, "provider_envelope_not_object");
  const choices = envelope.choices;
  if (!Array.isArray(choices) || choices.length === 0) {
    return invalidModelOutput(null, "invalid_provider_choices");
  }
  const firstChoice = choices[0];
  if (!isRecord(firstChoice)) return invalidModelOutput(null, "invalid_provider_choice");
  const message = firstChoice.message;
  if (!isRecord(message)) return invalidModelOutput(null, "invalid_provider_message");
  if (!Object.hasOwn(message, "content")) {
    return invalidModelOutput(null, "missing_provider_content");
  }

  let content: unknown;
  try {
    if (typeof message.content !== "string") {
      return invalidModelOutput(null, "invalid_model_content_type");
    }
    content = JSON.parse(message.content);
  } catch {
    return invalidModelOutput(null, "invalid_model_json");
  }

  if (!isRecord(content)) return invalidModelOutput(content, "model_output_not_object");
  if (
    Object.keys(content).length !== 2 ||
    !Object.hasOwn(content, "review") ||
    !Object.hasOwn(content, "chosen_name")
  ) {
    return invalidModelOutput(content, "invalid_model_fields");
  }

  const review = content.review;
  const chosenName = content.chosen_name;
  if (!isDecision(review) || (chosenName !== null && !isDecision(chosenName))) {
    return invalidModelOutput(content, "invalid_decision");
  }
  if ((input.displayName === undefined) !== (chosenName === null)) {
    return invalidModelOutput(content, "name_presence_mismatch");
  }

  return { status: "ok", reviewDecision: review, chosenNameDecision: chosenName };
}

const SUBMISSION_TIMEOUT_MS = 5_000;

/** Fails closed: only an explicit clear decision lets a review publish. */
export function contextualResult(classification: ModelClassification): ReviewContextualResult {
  if (classification.status !== "ok") return "unscorable";
  const { reviewDecision, chosenNameDecision } = classification;
  return reviewDecision === "flag" ||
    reviewDecision === "uncertain" ||
    chosenNameDecision === "flag" ||
    chosenNameDecision === "uncertain"
    ? "contextual"
    : "clear";
}

/** Contextual screening for reviews that passed every cheaper check. */
export class ReviewContextualScreening extends Context.Service<
  ReviewContextualScreening,
  { screen(input: ReviewScreeningInput): Effect.Effect<ReviewContextualResult> }
>()("g13/reviews/ReviewContextualScreening") {
  /** Groq with the API key read on each use. Needs `HttpClient`. */
  static readonly layer = (apiKey: () => string) =>
    Layer.effect(
      ReviewContextualScreening,
      Effect.gen(function* () {
        const client = yield* HttpClient.HttpClient;
        return ReviewContextualScreening.of({
          screen: (input) =>
            classifyWithGroq(input, apiKey(), { timeoutMs: SUBMISSION_TIMEOUT_MS }).pipe(
              Effect.map(contextualResult),
              Effect.provideService(HttpClient.HttpClient, client),
            ),
        });
      }),
    );
}
