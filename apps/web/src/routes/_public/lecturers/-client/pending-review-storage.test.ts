import { afterEach, beforeEach, expect, test } from "bun:test";
import { ReviewId } from "@g13/domain/reviews";
import { installBrowserStorage } from "@/test/browser-storage";
import {
  forgetPendingReviewIds,
  pendingReviewIdsFrom,
  readPendingReviewIds,
  readStoredPendingReviewIds,
  subscribePendingReviewIds,
  writePendingReviewIds,
} from "./pending-review-storage";

const key = "lecturer-pending-reviews:afiahayati";
const first = ReviewId.make("6f1c2f0e-3f3b-4c55-9d5e-0a8f4b7f1c01");
const second = ReviewId.make("0b9d5a52-7f0a-4a43-8a5b-5d1f3c2e9a02");

let browser: ReturnType<typeof installBrowserStorage>;
beforeEach(() => {
  browser = installBrowserStorage();
});
afterEach(() => browser.uninstall());

const shown = (storageKey = key) => pendingReviewIdsFrom(readStoredPendingReviewIds(storageKey));

test("held reviews are remembered per lecturer until the last one resolves", () => {
  writePendingReviewIds(key, [first, second]);
  expect(shown()).toEqual([first, second]);
  expect(shown("lecturer-pending-reviews:other")).toEqual([]);

  writePendingReviewIds(key, [second]);
  expect(shown()).toEqual([second]);
  writePendingReviewIds(key, []);
  expect(shown()).toEqual([]);
  expect(browser.values.has(key)).toBe(false);
});

test("only real review IDs come back from storage, each once", () => {
  browser.values.set(key, JSON.stringify([first, "not-a-review", 7, null, first, second]));
  expect(shown()).toEqual([first, second]);
  expect(readPendingReviewIds(key)).toEqual([first, second]);
  for (const damaged of ["{", '"text"', "{}", "null"]) {
    browser.values.set(key, damaged);
    expect(shown()).toEqual([]);
  }
});

test("the page hears about changes from itself and from other tabs until it unsubscribes", () => {
  let changes = 0;
  const unsubscribe = subscribePendingReviewIds(() => changes++);
  writePendingReviewIds(key, [first]);
  expect(changes).toBe(1);
  browser.changeInOtherTab(key, JSON.stringify([first, second]));
  expect(changes).toBe(2);
  expect(shown()).toEqual([first, second]);

  unsubscribe();
  writePendingReviewIds(key, []);
  browser.changeInOtherTab(key, "[]");
  expect(changes).toBe(2);
});

test("blocked storage shows no held reviews and tells the caller a new one was not saved", () => {
  browser.blocked = true;
  expect(shown()).toEqual([]);
  expect(() => writePendingReviewIds(key, [first])).toThrow("Storage is unavailable");
});

test("a resolved list that cannot be cleared stays hidden until a new review is held", () => {
  writePendingReviewIds(key, [first]);
  let changes = 0;
  const unsubscribe = subscribePendingReviewIds(() => changes++);
  forgetPendingReviewIds(key);
  expect(changes).toBe(1);
  expect(shown()).toEqual([]);

  writePendingReviewIds(key, [second]);
  expect(shown()).toEqual([second]);
  unsubscribe();
});
