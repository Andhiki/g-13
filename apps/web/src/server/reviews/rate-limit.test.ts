import { expect, test } from "bun:test";
import { withTestDatabase } from "../database.test-support";
import { allowReviewAction } from "./rate-limit";

const secret = "test-secret-".repeat(4);
const now = 3_600_000;

test(
  "likes have per-browser quotas shared across networks and IP backstop quotas",
  () =>
    withTestDatabase(async (db) => {
      const allow = (ip: string, browserId: string) =>
        allowReviewAction(db, { ip, browserId, secret, now }, "like");
      const browserA = crypto.randomUUID();
      const browserB = crypto.randomUUID();
      const sharedIp = "198.51.100.23";

      for (let attempt = 0; attempt < 60; attempt++) {
        expect(await allow(sharedIp, browserA)).toEqual({ allowed: true });
        expect(await allow(sharedIp, browserB)).toEqual({ allowed: true });
      }
      expect(await allow(sharedIp, browserA)).toEqual({ allowed: false, bucket: "like:browser" });
      expect(await allow(sharedIp, browserB)).toEqual({ allowed: false, bucket: "like:browser" });

      // The browser quota follows browser A when its IP changes.
      expect(await allow("198.51.100.24", browserA)).toEqual({
        allowed: false,
        bucket: "like:browser",
      });

      // Five rotated browser identifiers can use the 300-per-IP backstop.
      const backstopIp = "2001:db8:1:2::1";
      for (let browser = 0; browser < 5; browser++) {
        const browserId = crypto.randomUUID();
        for (let attempt = 0; attempt < 60; attempt++) {
          expect(await allow(backstopIp, browserId)).toEqual({ allowed: true });
        }
      }
      expect(await allow("2001:db8:1:2::2", crypto.randomUUID())).toEqual({
        allowed: false,
        bucket: "like:ip",
      });
      expect(await allow("2001:db8:1:3::1", crypto.randomUUID())).toEqual({ allowed: true });
    }),
  30_000,
);

test(
  "likes without a browser identifier use the strict IP quota",
  () =>
    withTestDatabase(async (db) => {
      const attempt = (browserId?: string | null) =>
        allowReviewAction(db, { ip: "203.0.113.8", browserId, secret, now }, "like");

      for (let count = 0; count < 60; count++) {
        expect(await attempt(null)).toEqual({ allowed: true });
      }
      expect(await attempt(undefined)).toEqual({ allowed: false, bucket: "like:ip_no_browser" });
    }),
  30_000,
);

test(
  "submissions return the denying bucket for browser, IP backstop, and missing-browser quotas",
  () =>
    withTestDatabase(async (db) => {
      const allow = (ip: string, browserId?: string | null) =>
        allowReviewAction(db, { ip, browserId, secret, now }, "submission");

      const browserId = crypto.randomUUID();
      for (let attempt = 0; attempt < 3; attempt++) {
        expect(await allow("198.51.100.30", browserId)).toEqual({ allowed: true });
      }
      expect(await allow("198.51.100.30", browserId)).toEqual({
        allowed: false,
        bucket: "submission:browser",
      });

      const backstopIp = "198.51.100.31";
      for (let attempt = 0; attempt < 20; attempt++) {
        expect(await allow(backstopIp, crypto.randomUUID())).toEqual({ allowed: true });
      }
      expect(await allow(backstopIp, crypto.randomUUID())).toEqual({
        allowed: false,
        bucket: "submission:ip",
      });

      for (let attempt = 0; attempt < 3; attempt++) {
        expect(await allow("203.0.113.9", null)).toEqual({ allowed: true });
      }
      expect(await allow("203.0.113.9", undefined)).toEqual({
        allowed: false,
        bucket: "submission:ip_no_browser",
      });
    }),
  30_000,
);
