import { expect, test } from "bun:test";
import { reviewTerms } from "./review-terms";

const newestOn = (year: number, month: number, day: number) =>
  reviewTerms(new Date(year, month - 1, day))[0];

test("the newest term is the one running on the date", () => {
  expect(newestOn(2026, 8, 1)).toBe("2026/2027 Ganjil");
  expect(newestOn(2026, 12, 31)).toBe("2026/2027 Ganjil");
  // The odd semester runs into January of the next calendar year.
  expect(newestOn(2027, 1, 31)).toBe("2026/2027 Ganjil");
  expect(newestOn(2027, 2, 1)).toBe("2026/2027 Genap");
  expect(newestOn(2027, 7, 31)).toBe("2026/2027 Genap");
  expect(newestOn(2027, 8, 1)).toBe("2027/2028 Ganjil");
});

test("earlier terms follow newest first, back to the 2021 curriculum's first term", () => {
  expect(reviewTerms(new Date(2022, 8, 1))).toEqual([
    "2022/2023 Ganjil",
    "2021/2022 Genap",
    "2021/2022 Ganjil",
  ]);
});
