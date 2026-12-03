import "@tanstack/react-start/server-only";
import { Context, Effect, Layer, Schema } from "effect";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";
import type { WebhookMessage } from "./message";

const timeoutMs = 5_000;

const PostedMessage = Schema.Struct({ id: Schema.String });

/** The maintainer-only channel's webhook, read on each use. Unset turns reporting off. */
export function errorWebhookUrl(): string | undefined {
  return process.env.DISCORD_ERROR_WEBHOOK_URL?.trim() || undefined;
}

/**
 * Posts a message and returns its ID, which later edits need. `wait=true` makes
 * Discord answer with the message instead of 204. Fails closed to null.
 */
export const postIncidentMessage = Effect.fn("postIncidentMessage")(function* (
  webhook: string,
  message: WebhookMessage,
) {
  const url = new URL(webhook);
  url.searchParams.set("wait", "true");
  const client = yield* HttpClient.HttpClient;
  return yield* client
    .execute(HttpClientRequest.post(url).pipe(HttpClientRequest.bodyJsonUnsafe(message)))
    .pipe(
      Effect.flatMap(HttpClientResponse.filterStatusOk),
      Effect.flatMap(HttpClientResponse.schemaBodyJson(PostedMessage)),
      Effect.map(({ id }) => id),
      Effect.timeout(timeoutMs),
      Effect.tapError((error) => Effect.logWarning("Incident message was not posted", error)),
      Effect.orElseSucceed(() => null),
    );
});

/** Replaces a posted message's embeds. A failed edit is logged and dropped. */
export const editIncidentMessage = Effect.fn("editIncidentMessage")(function* (
  webhook: string,
  messageId: string,
  message: WebhookMessage,
) {
  const url = new URL(webhook);
  url.pathname += `/messages/${encodeURIComponent(messageId)}`;
  const client = yield* HttpClient.HttpClient;
  yield* client
    .execute(HttpClientRequest.patch(url).pipe(HttpClientRequest.bodyJsonUnsafe(message)))
    .pipe(
      Effect.flatMap(HttpClientResponse.filterStatusOk),
      Effect.timeout(timeoutMs),
      Effect.tapError((error) => Effect.logWarning("Incident message was not edited", error)),
      Effect.ignore,
    );
});

/** Where incident reports go. Neither call fails: Discord being down never fails a request. */
export class ErrorWebhook extends Context.Service<
  ErrorWebhook,
  {
    /** False when no webhook is configured, as in local development and E2E. */
    enabled(): boolean;
    post(message: WebhookMessage): Effect.Effect<string | null>;
    edit(messageId: string, message: WebhookMessage): Effect.Effect<void>;
  }
>()("g13/incidents/ErrorWebhook") {
  /** Discord over HTTP. Needs `HttpClient`. */
  static readonly layer = Layer.effect(
    ErrorWebhook,
    Effect.gen(function* () {
      const client = yield* HttpClient.HttpClient;
      const withClient = <A>(program: Effect.Effect<A, never, HttpClient.HttpClient>) =>
        program.pipe(Effect.provideService(HttpClient.HttpClient, client));
      return ErrorWebhook.of({
        enabled: () => errorWebhookUrl() !== undefined,
        post: (message) => {
          const webhook = errorWebhookUrl();
          return webhook ? withClient(postIncidentMessage(webhook, message)) : Effect.succeed(null);
        },
        edit: (messageId, message) => {
          const webhook = errorWebhookUrl();
          return webhook
            ? withClient(editIncidentMessage(webhook, messageId, message))
            : Effect.void;
        },
      });
    }),
  );

  /** Reporting off, for the local-e2e Worker. */
  static readonly disabledLayer = Layer.succeed(
    ErrorWebhook,
    ErrorWebhook.of({
      enabled: () => false,
      post: () => Effect.succeed(null),
      edit: () => Effect.void,
    }),
  );
}
