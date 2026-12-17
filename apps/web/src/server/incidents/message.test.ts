import { expect, test } from "bun:test";
import { IncidentFingerprint } from "@g13/domain/incidents";
import type { ServerIncident } from "@g13/domain/incidents";
import type { Incident } from "./capture";
import { incidentMessage, noticeFor } from "./message";

const row: ServerIncident = {
  fingerprint: IncidentFingerprint.make("0123456789abcdef"),
  method: "GET",
  path: "/exam",
  status: 500,
  errorName: "Error",
  firstSeenAt: 0,
  openedAt: 0,
  lastSeenAt: 0,
  occurrences: 1,
  discordMessageId: null,
  messageUpdatedAt: null,
};

const baseIncident: Incident = {
  method: "GET",
  path: "/exam",
  url: "https://example.test/exam",
  status: 500,
  statusText: null,
  rayId: null,
  durationMs: 42,
  referer: null,
  serverFn: null,
  user: null,
  client: { ip: null, country: null, city: null, colo: null, userAgent: null },
  input: null,
  responseBody: null,
  error: null,
};

test("a stack containing a code fence cannot close the report's code block", () => {
  const message = incidentMessage(
    row,
    {
      ...baseIncident,
      error: { name: "Error", message: "x", stack: "Error: x\n```\nat run (a.ts:1:1)" },
    },
    "new",
  );
  const description = message.embeds[0]?.description ?? "";
  expect(description.match(/```/g)).toHaveLength(2);
  expect(description).toContain("`\u200b``");
});

test("includes full debugging context (URL, serverFn, user, client, referer, input, cause)", () => {
  const message = incidentMessage(
    row,
    {
      ...baseIncident,
      method: "POST",
      path: "/_serverFn/publishLecturerReview",
      url: "https://example.test/_serverFn/abc123?from=lecturers",
      status: 503,
      statusText: "Service Unavailable",
      rayId: "a65b9d79fa588208-SIN",
      durationMs: 315,
      referer: "https://example.test/lecturers/afiahayati",
      serverFn: {
        name: "publishLecturerReview",
        filename: "src/server/reviews/handler.ts",
      },
      user: {
        id: "usr-123",
        name: "Ada Lovelace",
        email: "ada@example.test",
        role: "admin",
      },
      client: {
        ip: "203.0.113.5",
        country: "ID",
        city: "Yogyakarta",
        colo: "SIN",
        userAgent: "Mozilla/5.0",
      },
      input: JSON.stringify({ lecturerId: "afiahayati", rating: 5 }),
      responseBody: JSON.stringify({ code: "UNAVAILABLE" }),
      error: {
        name: "Error",
        message: "Turnstile failed",
        stack: "Error: Turnstile failed\n    at submitReview (reviews/submission.service.ts:1:1)",
        cause: "TypeError: fetch failed",
      },
    },
    "new",
  );

  const embed = message.embeds[0];
  expect(embed?.title).toBe("503 POST /_serverFn/publishLecturerReview");
  const field = (name: string) => embed?.fields.find((item) => item.name === name)?.value;
  expect(field("Error")).toBe("Error: Turnstile failed\nCaused by: TypeError: fetch failed");
  expect(field("URL")).toBe("https://example.test/_serverFn/abc123?from=lecturers");
  expect(field("Server Fn")).toBe("`publishLecturerReview` (`src/server/reviews/handler.ts`)");
  expect(field("Referer")).toBe("https://example.test/lecturers/afiahayati");
  expect(field("User")).toBe("Ada Lovelace <ada@example.test> (admin)\nID: `usr-123`");
  expect(field("Client")).toBe("203.0.113.5 · Yogyakarta, ID (SIN)");
  expect(field("Duration")).toBe("315ms");
  expect(field("User-Agent")).toBe("Mozilla/5.0");
  expect(field("Input")).toContain("afiahayati");
  expect(field("Response")).toContain("UNAVAILABLE");
});

test("uses statusText and responseBody when no exception was recorded", () => {
  const message = incidentMessage(
    row,
    {
      ...baseIncident,
      status: 503,
      statusText: "Service Unavailable",
      responseBody: '{"error":"unconfigured"}',
    },
    "new",
  );
  const embed = message.embeds[0];
  const errorField = embed?.fields.find((item) => item.name === "Error")?.value;
  expect(errorField).toBe("HTTP 503 Service Unavailable (no exception recorded)");
  expect(embed?.description).toContain('{"error":"unconfigured"}');
  expect(embed?.fields.find((item) => item.name === "Response")).toBeUndefined();
});

test("keeps total embed size under Discord's 6,000-character limit", () => {
  const message = incidentMessage(
    row,
    {
      ...baseIncident,
      url: `https://example.test/${"a".repeat(2_000)}`,
      referer: `https://example.test/${"r".repeat(2_000)}`,
      client: {
        ip: "203.0.113.5",
        country: "ID",
        city: "Yogyakarta",
        colo: "SIN",
        userAgent: "u".repeat(2_000),
      },
      input: "i".repeat(2_000),
      responseBody: "b".repeat(2_000),
      error: {
        name: "Error",
        message: "m".repeat(2_000),
        stack: "s".repeat(8_000),
      },
    },
    "new",
  );

  const embed = message.embeds[0];
  expect(embed).toBeDefined();
  const total =
    (embed?.title.length ?? 0) +
    (embed?.description?.length ?? 0) +
    (embed?.footer.text.length ?? 0) +
    (embed?.fields.reduce((sum, f) => sum + f.name.length + f.value.length, 0) ?? 0);
  expect(total).toBeLessThanOrEqual(6_000);
});

test("the first failure, a reopen, and each power of ten post; other counts edit", () => {
  const at = (occurrences: number, openedAt = 0) => noticeFor({ ...row, occurrences, openedAt });
  expect(at(1)).toBe("new");
  expect(at(1, 5)).toBe("regressed");
  expect([10, 100, 1_000].map((count) => at(count))).toEqual(["growing", "growing", "growing"]);
  expect([2, 9, 11, 99, 101, 999].map((count) => at(count))).toEqual([
    null,
    null,
    null,
    null,
    null,
    null,
  ]);
});
