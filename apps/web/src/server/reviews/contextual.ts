import { Context, Effect, Layer } from "effect";
import { HttpClient } from "effect/http";
import { truncateTraceText } from "./langfuse";
import type { QwenModerationObservation, TokenUsageDetails } from "./langfuse";
import { isRecord, postModerationJson, providerModel } from "./moderation-http";
import type { ReviewScreeningInput } from "./screening";

export const GROQ_MODEL = "qwen/qwen3.8-27b";
export const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
export const GROQ_MODEL_PARAMETERS = {
  temperature: 0,
  max_completion_tokens: 512,
  response_format: "json_schema",
} as const;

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

export type GroqClassificationRun = {
  classification: ModelClassification;
  observation: QwenModerationObservation;
};

export type ContextualScreeningRun = {
  result: ReviewContextualResult;
  observation?: QwenModerationObservation;
};

const decisions = ["clear", "flag", "uncertain"] as const;

const MODERATION_SYSTEM_PROMPT = `Classify lecturer-review content for personal abuse, not for disagreement or poor ratings.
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

function readTokenCount(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.trunc(value)
    : undefined;
}

/** Extracts normalized input/output/total token counts from a Groq chat completion envelope. */
function extractUsageDetails(envelope: unknown): TokenUsageDetails | undefined {
  if (!isRecord(envelope) || !isRecord(envelope.usage)) return undefined;
  const usage = envelope.usage;
  const input = readTokenCount(usage.prompt_tokens) ?? readTokenCount(usage.input_tokens);
  const output = readTokenCount(usage.completion_tokens) ?? readTokenCount(usage.output_tokens);
  const total =
    readTokenCount(usage.total_tokens) ??
    (input !== undefined && output !== undefined ? input + output : undefined);
  if (input === undefined && output === undefined && total === undefined) return undefined;
  return {
    ...(input !== undefined ? { input } : null),
    ...(output !== undefined ? { output } : null),
    ...(total !== undefined ? { total } : null),
  };
}

/** Validates Groq's chat completion envelope and the model's strict-JSON answer. */
function parseGroqEnvelope(
  envelope: unknown,
  input: ModerationInput,
): { classification: ModelClassification; rawContent?: string } {
  if (!isRecord(envelope)) {
    return { classification: invalidModelOutput(null, "provider_envelope_not_object") };
  }
  const choices = envelope.choices;
  if (!Array.isArray(choices) || choices.length === 0) {
    return { classification: invalidModelOutput(null, "invalid_provider_choices") };
  }
  const firstChoice: unknown = choices[0];
  if (!isRecord(firstChoice)) {
    return { classification: invalidModelOutput(null, "invalid_provider_choice") };
  }
  const message = firstChoice.message;
  if (!isRecord(message)) {
    return { classification: invalidModelOutput(null, "invalid_provider_message") };
  }
  if (!Object.hasOwn(message, "content")) {
    return { classification: invalidModelOutput(null, "missing_provider_content") };
  }
  if (typeof message.content !== "string") {
    return { classification: invalidModelOutput(null, "invalid_model_content_type") };
  }
  const rawContent = message.content;

  let content: unknown;
  try {
    content = JSON.parse(rawContent);
  } catch {
    return { classification: invalidModelOutput(null, "invalid_model_json"), rawContent };
  }

  if (!isRecord(content)) {
    return { classification: invalidModelOutput(content, "model_output_not_object"), rawContent };
  }
  if (
    Object.keys(content).length !== 2 ||
    !Object.hasOwn(content, "review") ||
    !Object.hasOwn(content, "chosen_name")
  ) {
    return { classification: invalidModelOutput(content, "invalid_model_fields"), rawContent };
  }

  const review = content.review;
  const chosenName = content.chosen_name;
  if (!isDecision(review) || (chosenName !== null && !isDecision(chosenName))) {
    return { classification: invalidModelOutput(content, "invalid_decision"), rawContent };
  }
  if ((input.displayName === undefined) !== (chosenName === null)) {
    return { classification: invalidModelOutput(content, "name_presence_mismatch"), rawContent };
  }

  return {
    classification: { status: "ok", reviewDecision: review, chosenNameDecision: chosenName },
    rawContent,
  };
}

function groqRun(
  classification: ModelClassification,
  observation: Omit<QwenModerationObservation, "modelParameters" | "classification" | "verdict">,
): GroqClassificationRun {
  return {
    classification,
    observation: {
      modelParameters: GROQ_MODEL_PARAMETERS,
      classification,
      verdict: contextualResult(classification),
      ...observation,
    },
  };
}

/**
 * Sends the review and chosen name to Groq in one strict-JSON request and
 * captures the request/response observation for Langfuse tracing.
 */
export const classifyWithGroqDetailed = Effect.fn("classifyWithGroqDetailed")(function* (
  input: ModerationInput,
  apiKey: string,
  options: { timeoutMs: number },
): Effect.fn.Return<GroqClassificationRun, never, HttpClient.HttpClient> {
  const messages = [
    { role: "system", content: MODERATION_SYSTEM_PROMPT },
    {
      role: "user",
      content: JSON.stringify({
        review: input.body,
        chosen_display_name: input.displayName ?? null,
      }),
    },
  ];
  const response = yield* postModerationJson({
    endpoint: GROQ_ENDPOINT,
    apiKey,
    timeoutMs: options.timeoutMs,
    payload: {
      model: GROQ_MODEL,
      temperature: GROQ_MODEL_PARAMETERS.temperature,
      max_completion_tokens: GROQ_MODEL_PARAMETERS.max_completion_tokens,
      messages,
      response_format: {
        type: "json_schema",
        json_schema: { name: "lecturer_review_moderation", strict: true, schema: responseSchema },
      },
    },
  });
  const timing = {
    startedAtMs: response.startedAtMs,
    endedAtMs: response.endedAtMs,
    latencyMs: response.latencyMs,
    ...(response.httpStatus !== undefined ? { httpStatus: response.httpStatus } : null),
  };

  if (!response.ok) {
    return groqRun(requestError(response.errorCode), {
      model: GROQ_MODEL,
      input: messages,
      output: response.rawText !== undefined ? { raw: truncateTraceText(response.rawText) } : null,
      error: response.errorCode,
      ...timing,
    });
  }

  const usageDetails = extractUsageDetails(response.parsed);
  const { classification, rawContent } = parseGroqEnvelope(response.parsed, input);
  const output =
    classification.status === "ok"
      ? {
          rawContent: rawContent ?? null,
          parsed: {
            review: classification.reviewDecision,
            chosen_name: classification.chosenNameDecision,
          },
        }
      : rawContent !== undefined
        ? { rawContent: truncateTraceText(rawContent), errorCode: classification.errorCode }
        : { raw: truncateTraceText(response.rawText), errorCode: classification.errorCode };

  return groqRun(classification, {
    model: providerModel(response.parsed, GROQ_MODEL),
    input: messages,
    output,
    ...(usageDetails ? { usageDetails } : null),
    ...(classification.status === "ok" ? null : { error: classification.errorCode }),
    ...timing,
  });
});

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
  return (yield* classifyWithGroqDetailed(input, apiKey, options)).classification;
});

const SUBMISSION_TIMEOUT_MS = 5000;

/** Fails closed: only an explicit clear decision lets a review publish. */
function contextualResult(classification: ModelClassification): ReviewContextualResult {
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
  {
    screen(input: ReviewScreeningInput): Effect.Effect<ReviewContextualResult>;
    screenDetailed?(input: ReviewScreeningInput): Effect.Effect<ContextualScreeningRun>;
  }
>()("g13/reviews/ReviewContextualScreening") {
  /** Groq with the API key read on each use. Needs `HttpClient`. */
  static readonly layer = (apiKey: () => string) =>
    Layer.effect(
      ReviewContextualScreening,
      Effect.gen(function* () {
        const client = yield* HttpClient.HttpClient;
        const runDetailed = (input: ReviewScreeningInput) =>
          classifyWithGroqDetailed(input, apiKey(), { timeoutMs: SUBMISSION_TIMEOUT_MS }).pipe(
            Effect.map((run): ContextualScreeningRun => ({
              result: contextualResult(run.classification),
              observation: run.observation,
            })),
            Effect.provideService(HttpClient.HttpClient, client),
          );
        return ReviewContextualScreening.of({
          screen: (input) => runDetailed(input).pipe(Effect.map((run) => run.result)),
          screenDetailed: runDetailed,
        });
      }),
    );
}
