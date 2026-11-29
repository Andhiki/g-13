import { expect, test } from "bun:test";
import { reviewActions, reviewState } from "./moderation";

test("offers every legal move for each review state and nothing once deleted", () => {
  expect(reviewActions("pending")).toEqual(["approve", "hide", "delete"]);
  expect(reviewActions("published")).toEqual(["hide", "delete"]);
  expect(reviewActions("hidden")).toEqual(["restore", "delete"]);
  expect(reviewActions("deleted")).toEqual([]);
});

test("treats a deleted review as deleted whatever its stored status", () => {
  expect(reviewState({ status: "published", deletedAt: null })).toBe("published");
  expect(reviewState({ status: "pending", deletedAt: new Date(0) })).toBe("deleted");
});
