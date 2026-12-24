import { expect, test } from "bun:test";
import { includesEveryWord } from "./text-match";

const answer = "Berapa SKS yang dibutuhkan untuk lulus? Kamu perlu menyelesaikan minimal 144 SKS.";

test("every word has to appear, in any order and case", () => {
  expect(includesEveryWord(answer, "lulus sks", "id-ID")).toBe(true);
  expect(includesEveryWord(answer, "  MINIMAL   lulus ", "id-ID")).toBe(true);
  expect(includesEveryWord(answer, "lulus cuti", "id-ID")).toBe(false);
});

test("a blank query matches everything", () => {
  expect(includesEveryWord(answer, " ", "id-ID")).toBe(true);
});
