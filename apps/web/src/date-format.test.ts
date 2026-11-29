import { expect, test } from "bun:test";
import { formatAge } from "./date-format";

const day = 86_400_000;
const now = Date.UTC(2026, 10, 28);

test("formats ages in days, then months, then years", () => {
  expect(formatAge(now, "en", now)).toBe("today");
  expect(formatAge(now - 3 * day, "en", now)).toBe("3 days ago");
  expect(formatAge(now - 90 * day, "en", now)).toBe("3 months ago");
  expect(formatAge(now - 800 * day, "en", now)).toBe("2 years ago");
  expect(formatAge(now - 800 * day, "id", now)).toBe("2 tahun yang lalu");
});
