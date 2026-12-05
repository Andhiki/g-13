import { describe, expect, test } from "bun:test";
import { validateCurriculumSearch } from "./search";

describe("curriculum search parameters", () => {
  test.each(["2021", 2021])("preserves a 2021 deep link parsed as %p", (kurikulum) => {
    expect(validateCurriculumSearch({ kurikulum, mk: "MII21-1203" })).toEqual({
      kurikulum: "2021",
      mk: "MII21-1203",
    });
  });

  test("drops values that are not text or numbers", () => {
    for (const value of [undefined, null, "", {}, ["2026"]]) {
      expect(validateCurriculumSearch({ kurikulum: value, mk: value })).toEqual({
        kurikulum: undefined,
        mk: undefined,
      });
    }
  });
});
