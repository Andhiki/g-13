import { Context, Effect, Layer } from "effect";
import type { ReviewScreeningInput } from "./screening";

export const GROQ_MODEL = "qwen/qwen3.8-27b";
export const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";

export type ModerationDecision = "clear" | "flag" | "uncertain";
export type ModelStatus = "ok" | "request_error" | "validation_error" | "not_run";
export type ModerationInput = { body: string; displayName?: string };
export type GroqFetcher = (input: string, init?: RequestInit) => Promise<Response>;

export type ModelClassification = {
  status: ModelStatus;
  reviewDecision: ModerationDecision | null;
  chosenNameDecision: ModerationDecision | null;
  errorCode?: string;
};

/** What contextual screening found. `contextual` maps to the pending reason. */
export type ReviewContextualResult = "clear" | "contextual" | "unscorable";

export type ReviewContextualProvider = (
  input: ReviewScreeningInput,
) => Promise<ReviewContextualResult>;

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
  return decisions.includes(value as ModerationDecision);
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

/**
 * Sends the review and chosen name to Groq in one strict-JSON request.
 * Callers choose the timeout: the submission path uses 5 seconds, the
 * offline evaluation keeps the pilot's 10.
 */
export async function classifyWithGroq(
  input: ModerationInput,
  apiKey: string,
  fetcher: GroqFetcher = fetch,
  options: { timeoutMs?: number } = {},
): Promise<ModelClassification> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    return {
      status: "request_error",
      reviewDecision: null,
      chosenNameDecision: null,
      errorCode: "missing_api_key",
    };
  }

  let response: Response;
  try {
    response = await fetcher(GROQ_ENDPOINT, {
      method: "POST",
      headers: {
        authorization: `Bearer ${trimmedKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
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
      signal: AbortSignal.timeout(options.timeoutMs ?? 10_000),
    });
  } catch (error) {
    const isTimeout =
      error instanceof DOMException &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    return {
      status: "request_error",
      reviewDecision: null,
      chosenNameDecision: null,
      errorCode: isTimeout ? "timeout" : "fetch_failed",
    };
  }

  if (!response.ok) {
    return {
      status: "request_error",
      reviewDecision: null,
      chosenNameDecision: null,
      errorCode: `http_${response.status}`,
    };
  }

  let envelope: unknown;
  try {
    envelope = await response.json();
  } catch {
    return {
      status: "request_error",
      reviewDecision: null,
      chosenNameDecision: null,
      errorCode: "invalid_provider_json",
    };
  }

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
export function createQwenModerationProvider(
  apiKey: string,
  fetcher: GroqFetcher = fetch,
): ReviewContextualProvider {
  return async (input) => {
    const classification = await classifyWithGroq(input, apiKey, fetcher, {
      timeoutMs: SUBMISSION_TIMEOUT_MS,
    });
    if (classification.status !== "ok") return "unscorable";
    const { reviewDecision, chosenNameDecision } = classification;
    return reviewDecision === "flag" ||
      reviewDecision === "uncertain" ||
      chosenNameDecision === "flag" ||
      chosenNameDecision === "uncertain"
      ? "contextual"
      : "clear";
  };
}

export async function screenReviewContext(
  input: ReviewScreeningInput,
  provider: ReviewContextualProvider,
): Promise<ReviewContextualResult> {
  try {
    return await provider(input);
  } catch {
    return "unscorable";
  }
}

/** Contextual screening for reviews that passed every cheaper check. */
export class ReviewContextualScreening extends Context.Service<
  ReviewContextualScreening,
  { screen(input: ReviewScreeningInput): Effect.Effect<ReviewContextualResult> }
>()("g13/reviews/ReviewContextualScreening") {
  static readonly layer = (provider: () => ReviewContextualProvider) =>
    Layer.succeed(
      ReviewContextualScreening,
      ReviewContextualScreening.of({
        screen: (input) => Effect.promise(() => screenReviewContext(input, provider())),
      }),
    );
}
