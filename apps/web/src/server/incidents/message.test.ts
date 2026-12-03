import { expect, test } from "bun:test";
import { IncidentFingerprint, type ServerIncident } from "@g13/domain/incidents";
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

test("a stack containing a code fence cannot close the report's code block", () => {
  const message = incidentMessage(
    row,
    {
      method: "GET",
      path: "/exam",
      status: 500,
      rayId: null,
      error: { name: "Error", message: "x", stack: "Error: x\n```\nat run (a.ts:1:1)" },
    },
    "new",
  );
  const description = message.embeds[0]?.description ?? "";
  expect(description.match(/```/g)).toHaveLength(2);
  expect(description).toContain("`\u200b``");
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
