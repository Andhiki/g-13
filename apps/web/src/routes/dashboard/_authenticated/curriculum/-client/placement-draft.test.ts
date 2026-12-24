import { expect, test } from "bun:test";
import { seededCurriculumCatalog } from "@/test/curricula";
import { emptyPlacement, placementDraft, placementFromDraft } from "./placement-draft";

test("opening and saving any stored placement unchanged keeps it as it was", async () => {
  for (const { curriculum } of await seededCurriculumCatalog()) {
    for (const course of curriculum.all) {
      for (const placement of course.placements) {
        expect(placementFromDraft(placementDraft(placement)), course.id).toEqual({ placement });
      }
    }
  }
});

test("empty numbers save as unknown, never as zero", () => {
  expect(placementFromDraft(emptyPlacement)).toEqual({
    placement: {
      ...emptyPlacement,
      semester: null,
      credits: null,
      printedPage: null,
      pdfPage: null,
    },
  });
});

test("typed numbers are saved as numbers and name an unlabelled semester", () => {
  const draft = { ...emptyPlacement, semester: " 5 ", credits: "0", printedPage: "12" };
  expect(placementFromDraft(draft)).toMatchObject({
    placement: { semester: 5, semesterLabel: "5", credits: 0, printedPage: 12, pdfPage: null },
  });
  expect(placementFromDraft({ ...draft, semesterLabel: " Gasal " })).toMatchObject({
    placement: { semester: 5, semesterLabel: "Gasal" },
  });
});

test("every number that is not a whole number in range is reported on its own field", () => {
  const result = placementFromDraft({
    ...emptyPlacement,
    semester: "0",
    credits: "-1",
    printedPage: "1.5",
    pdfPage: "abc",
  });
  if (!("errors" in result)) throw new Error("Expected the draft to be rejected");
  expect(Object.keys(result.errors).sort()).toEqual([
    "credits",
    "pdfPage",
    "printedPage",
    "semester",
  ]);
  expect(result.errors.credits).toContain("at least 0");
  expect(result.errors.printedPage).toContain("at least 1");
});

test("a semester past the end of the degree is reported, so a typo adds no map lanes", () => {
  expect(placementFromDraft({ ...emptyPlacement, semester: "8" })).toMatchObject({
    placement: { semester: 8 },
  });
  expect(placementFromDraft({ ...emptyPlacement, semester: "55" })).toEqual({
    errors: { semester: "Enter a whole number from 1 to 8, or leave it empty." },
  });
});
