import { Context, Effect, Layer, Schema } from "effect";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";
import englishEntries from "@dsojevic/profanity-list/en.json";

export type ReviewScreeningResult = "clear" | "flagged" | "unscorable";

/** What screening found, by cause: contact details, a moderation flag, profanity, or no score. */
export type ReviewScreeningOutcome =
  "clear" | "contact-details" | "moderation" | "profanity" | "unscorable";

export type ReviewScreeningInput = {
  body: string;
  displayName?: string;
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

const indonesian: typeof import("indonesian-badwords") = require("indonesian-badwords");
const profanity = new indonesian.Badwords({
  dictionary: [...indonesian.dictionary, ...englishWords],
  mode: "word",
});

function hasContactDetails({ body, displayName }: ReviewScreeningInput): boolean {
  return [body, displayName ?? ""].some(
    (text) =>
      urlOrEmail.test(text) ||
      bareDomain.test(text.replace(standaloneComputingDegree, " ")) ||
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

/**
 * Classifies the body and chosen name with OpenAI Omni moderation. Only the
 * harassment and hate categories count. Fails closed: a missing key, an error
 * status, a timeout or a malformed response is unscorable.
 */
export const classifyWithOmni = Effect.fn("classifyWithOmni")(function* (
  { body, displayName }: ReviewScreeningInput,
  apiKey: string,
) {
  if (!apiKey) return "unscorable";
  const texts = [body, ...(displayName ? [displayName] : [])];
  const client = yield* HttpClient.HttpClient;
  return yield* client
    .execute(
      HttpClientRequest.post("https://api.openai.com/v1/moderations").pipe(
        HttpClientRequest.bearerToken(apiKey),
        HttpClientRequest.bodyJsonUnsafe({ model: "omni-moderation-latest", input: texts }),
      ),
    )
    .pipe(
      Effect.flatMap(HttpClientResponse.filterStatusOk),
      Effect.flatMap(HttpClientResponse.schemaBodyJson(OmniResponse)),
      Effect.map(({ results }): ReviewScreeningResult => {
        if (results.length !== texts.length) return "unscorable";
        return results.some(({ categories }) => Object.values(categories).includes(true))
          ? "flagged"
          : "clear";
      }),
      Effect.timeout(5_000),
      Effect.orElseSucceed((): ReviewScreeningResult => "unscorable"),
    );
});

/** Text moderation for review bodies and chosen names. */
export class OmniModeration extends Context.Service<
  OmniModeration,
  { classify(input: ReviewScreeningInput): Effect.Effect<ReviewScreeningResult> }
>()("g13/reviews/OmniModeration") {
  /** Omni with the API key read on each use. Needs `HttpClient`. */
  static readonly layer = (apiKey: () => string) =>
    Layer.effect(
      OmniModeration,
      Effect.gen(function* () {
        const client = yield* HttpClient.HttpClient;
        return OmniModeration.of({
          classify: (input) =>
            classifyWithOmni(input, apiKey()).pipe(
              Effect.provideService(HttpClient.HttpClient, client),
            ),
        });
      }),
    );
}

/** Screens review text: contact details first, then Omni, then the profanity dictionary. */
export const screenReviewText = Effect.fn("screenReviewText")(function* (
  input: ReviewScreeningInput,
) {
  if (hasContactDetails(input)) return "contact-details" satisfies ReviewScreeningOutcome;
  const moderation = yield* (yield* OmniModeration).classify(input);
  if (moderation === "flagged") return "moderation" satisfies ReviewScreeningOutcome;
  if (moderation === "unscorable") return "unscorable" satisfies ReviewScreeningOutcome;
  return hasProfanity(input) ? "profanity" : "clear";
});
