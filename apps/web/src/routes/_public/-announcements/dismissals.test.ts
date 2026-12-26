import { expect, test } from "bun:test";
import { DISMISSAL_RETENTION_MS, parseDismissedAnnouncements } from "./dismissals";

const now = 1_700_000_000_000;

test("parses valid dismissal records and prunes expired entries", () => {
  expect(parseDismissedAnnouncements(null, now)).toEqual({});
  expect(parseDismissedAnnouncements("not json", now)).toEqual({});
  expect(parseDismissedAnnouncements("[1,2]", now)).toEqual({});
  expect(
    parseDismissedAnnouncements(
      JSON.stringify({ fresh: now - 1000, stale: now - DISMISSAL_RETENTION_MS - 1 }),
      now,
    ),
  ).toEqual({ fresh: now - 1000 });
});
