import { expect, test } from "bun:test";
import { Effect } from "effect";
import { createDatabase } from "@g13/db/client";
import { serverIncidents } from "@g13/db/schema/server-incidents";
import { createTestPlatformProxy } from "@/test/database";
import { databaseRunners } from "../database.test-support";
import type { Incident } from "./capture";
import type { WebhookMessage } from "./message";
import { quietPeriodMs } from "./repository";
import { reportIncident } from "./service";
import { ErrorWebhook } from "./webhook";

const incident: Incident = {
  method: "POST",
  path: "/_serverFn/listReviews",
  url: "https://example.test/_serverFn/0123456789abcdef",
  status: 500,
  statusText: "Internal Server Error",
  rayId: "8f00000000000000-SIN",
  durationMs: 120,
  referer: "https://example.test/lecturers",
  serverFn: { name: "listReviews", filename: "src/server/reviews/handler.ts" },
  user: null,
  client: { ip: "203.0.113.10", country: "ID", city: null, colo: "SIN", userAgent: "TestAgent" },
  input: null,
  responseBody: null,
  error: {
    name: "TypeError",
    message: "no such table: lecturer_reviews @everyone",
    stack: "TypeError: no such table\n    at listReviews (src/server/reviews/repository.ts:10:3)",
  },
};

/** Records what the service sends to Discord; every post gets the next message ID unless `failPosts`. */
function fakeWebhook(state = { failPosts: false }) {
  const calls: Array<
    | { kind: "post"; message: WebhookMessage }
    | { kind: "edit"; id: string; message: WebhookMessage }
  > = [];
  const service = ErrorWebhook.of({
    enabled: () => true,
    post: (message) =>
      Effect.sync(() => {
        calls.push({ kind: "post", message });
        return state.failPosts
          ? null
          : `message-${calls.filter((call) => call.kind === "post").length}`;
      }),
    edit: (id, message) => Effect.sync(() => void calls.push({ kind: "edit", id, message })),
  });
  return { calls, service };
}

test("posts once per episode, edits at most once a minute, and posts again at 10 and after a quiet week", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    const { run } = databaseRunners(db);
    const { calls, service } = fakeWebhook();
    const report = (now: number) =>
      run(reportIncident(incident).pipe(Effect.provideService(ErrorWebhook, service)), { now });

    const start = Date.parse("2026-12-01T00:00:00Z");
    await report(start);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ kind: "post", message: { content: "New 5xx" } });
    expect(calls[0]?.message.allowed_mentions).toEqual({ parse: [] });

    // Within the minute: counted, not edited.
    await report(start + 10_000);
    expect(calls).toHaveLength(1);

    // After it: one edit of the posted message, with the new count and no new headline.
    await report(start + 61_000);
    await report(start + 62_000);
    expect(calls).toHaveLength(2);
    expect(calls[1]).toMatchObject({ kind: "edit", id: "message-1" });
    expect(calls[1]?.message.content).toBeUndefined();
    const editFields = calls[1]?.message.embeds[0]?.fields ?? [];
    expect(editFields.find((field) => field.name === "Error")).toEqual({
      name: "Error",
      value: "TypeError: no such table: lecturer_reviews @everyone",
      inline: false,
    });
    expect(editFields.find((field) => field.name === "Occurrences")).toEqual({
      name: "Occurrences",
      value: "3",
      inline: true,
    });

    for (let second = 63; second < 68; second++) await report(start + second * 1_000);
    expect(calls.filter((call) => call.kind === "post")).toHaveLength(1);
    await report(start + 68_000);
    expect(calls.at(-1)).toMatchObject({
      kind: "post",
      message: { content: "5xx reached 10 occurrences" },
    });

    const reopened = start + 68_000 + quietPeriodMs + 1;
    await report(reopened);
    expect(calls.at(-1)).toMatchObject({
      kind: "post",
      message: { content: "5xx is back after a quiet week" },
    });

    const [row] = await db.select().from(serverIncidents);
    expect(row).toMatchObject({
      method: "POST",
      path: "/_serverFn/listReviews",
      errorName: "TypeError",
      firstSeenAt: start,
      openedAt: reopened,
      lastSeenAt: reopened,
      occurrences: 1,
      discordMessageId: "message-3",
    });
  } finally {
    await platform.dispose();
  }
}, 30_000);

test("exactly 7 quiet days do not reopen, and edits never reach a previous episode's message", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    const { run } = databaseRunners(db);
    const state = { failPosts: false };
    const { calls, service } = fakeWebhook(state);
    const report = (now: number) =>
      run(reportIncident(incident).pipe(Effect.provideService(ErrorWebhook, service)), { now });

    const start = Date.parse("2026-12-01T00:00:00Z");
    await report(start);
    // Exactly 7 days is not "more than": counted and edited, not reopened.
    await report(start + quietPeriodMs);
    // The reopening post fails, so the row has no message to edit.
    state.failPosts = true;
    const reopened = start + 2 * quietPeriodMs + 1;
    await report(reopened);
    await report(reopened + 61_000);

    expect(calls.map((call) => call.kind)).toEqual(["post", "edit", "post"]);
  } finally {
    await platform.dispose();
  }
}, 30_000);

test("records nothing while no webhook is configured", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    const { run } = databaseRunners(db);
    await run(
      reportIncident(incident).pipe(
        Effect.provideService(
          ErrorWebhook,
          ErrorWebhook.of({
            enabled: () => false,
            post: () => Effect.succeed(null),
            edit: () => Effect.void,
          }),
        ),
      ),
    );
    expect(await db.select().from(serverIncidents)).toEqual([]);
  } finally {
    await platform.dispose();
  }
}, 30_000);
