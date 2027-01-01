import "@tanstack/react-start/server-only";
import { Context, Effect, Layer, Schema } from "effect";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";
import type { WebhookMessage } from "./message";

const timeoutMs = 5000;
const PostedMessage = Schema.Struct({ id: Schema.String });

function errorWebhookUrl(): string | undefined {
  return process.env.DISCORD_ERROR_WEBHOOK_URL?.trim() || undefined;
}

function sendWebhook<A, E>(
  request: HttpClientRequest.HttpClientRequest,
  message: WebhookMessage,
  parse: (response: HttpClientResponse.HttpClientResponse) => Effect.Effect<A, E>,
  failureLog: string,
  fallback: A,
): Effect.Effect<A, never, HttpClient.HttpClient> {
  return HttpClient.HttpClient.use((client) =>
    client.execute(HttpClientRequest.bodyJsonUnsafe(request, message)),
  ).pipe(
    Effect.flatMap(HttpClientResponse.filterStatusOk),
    Effect.flatMap(parse),
    Effect.timeout(timeoutMs),
    Effect.tapError((error) => Effect.logWarning(failureLog, error)),
    Effect.orElseSucceed(() => fallback),
  );
}

/** Returns the posted message's ID, or null on failure. `wait=true` makes Discord return the message. */
export const postIncidentMessage = Effect.fn("postIncidentMessage")(function* (
  webhook: string,
  message: WebhookMessage,
) {
  const url = new URL(webhook);
  url.searchParams.set("wait", "true");
  return yield* sendWebhook(
    HttpClientRequest.post(url),
    message,
    (response) =>
      HttpClientResponse.schemaBodyJson(PostedMessage)(response).pipe(Effect.map(({ id }) => id)),
    "Incident message was not posted",
    null,
  );
});

export const editIncidentMessage = Effect.fn("editIncidentMessage")(function* (
  webhook: string,
  messageId: string,
  message: WebhookMessage,
) {
  const url = new URL(webhook);
  url.pathname += `/messages/${encodeURIComponent(messageId)}`;
  yield* sendWebhook(
    HttpClientRequest.patch(url),
    message,
    () => Effect.void,
    "Incident message was not edited",
    undefined,
  );
});

/** Neither call fails, so a Discord outage never fails a request. */
export class ErrorWebhook extends Context.Service<
  ErrorWebhook,
  {
    /** False when no webhook is configured, as in local development and E2E. */
    enabled(): boolean;
    /** The deployed Worker version, shown in every message. */
    readonly version: string;
    post(message: WebhookMessage): Effect.Effect<string | null>;
    edit(messageId: string, message: WebhookMessage): Effect.Effect<void>;
  }
>()("g13/incidents/ErrorWebhook") {
  /** Discord over HTTP. Needs `HttpClient`. */
  static readonly layer = (version: string) =>
    Layer.effect(
      ErrorWebhook,
      Effect.map(HttpClient.HttpClient, (client) => {
        const whenConfigured = <A>(
          run: (webhook: string) => Effect.Effect<A, never, HttpClient.HttpClient>,
          fallback: A,
        ) => {
          const webhook = errorWebhookUrl();
          return webhook
            ? run(webhook).pipe(Effect.provideService(HttpClient.HttpClient, client))
            : Effect.succeed(fallback);
        };
        return ErrorWebhook.of({
          enabled: () => errorWebhookUrl() !== undefined,
          version,
          post: (message) =>
            whenConfigured((webhook) => postIncidentMessage(webhook, message), null),
          edit: (messageId, message) =>
            whenConfigured(
              (webhook) => editIncidentMessage(webhook, messageId, message),
              undefined,
            ),
        });
      }),
    );

  /** Reporting off, for the local-e2e Worker. */
  static readonly disabledLayer = Layer.succeed(
    ErrorWebhook,
    ErrorWebhook.of({
      enabled: () => false,
      version: "",
      post: () => Effect.succeed(null),
      edit: () => Effect.void,
    }),
  );
}
