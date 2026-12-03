import { expect, test } from "bun:test";
import { runWithFetch } from "@/test/http";
import type { WebhookMessage } from "./message";
import { editIncidentMessage, postIncidentMessage } from "./webhook";

const webhook = "https://discord.com/api/webhooks/123/token";
const message: WebhookMessage = { content: "New 5xx", embeds: [], allowed_mentions: { parse: [] } };

test("posts the message and returns the ID Discord assigned", async () => {
  const sent: Array<{ method: string; url: string; body: unknown }> = [];
  const id = await runWithFetch(postIncidentMessage(webhook, message), async (request) => {
    sent.push({ method: request.method, url: request.url, body: await request.json() });
    return Response.json({ id: "message-1", channel_id: "channel" });
  });

  expect(id).toBe("message-1");
  expect(sent).toEqual([{ method: "POST", url: `${webhook}?wait=true`, body: message }]);
});

test("a failed post returns null instead of failing", async () => {
  expect(
    await runWithFetch(
      postIncidentMessage(webhook, message),
      () => new Response("rate limited", { status: 429 }),
    ),
  ).toBeNull();
  expect(
    await runWithFetch(postIncidentMessage(webhook, message), () => {
      throw new Error("network down");
    }),
  ).toBeNull();
});

test("edits the posted message by its ID and ignores a failure", async () => {
  const sent: Request[] = [];
  await runWithFetch(editIncidentMessage(webhook, "message-1", message), (request) => {
    sent.push(request);
    return new Response("missing", { status: 404 });
  });

  expect(sent[0]?.method).toBe("PATCH");
  expect(sent[0]?.url).toBe(`${webhook}/messages/message-1`);
});
