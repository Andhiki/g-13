import { describe, expect, test } from "bun:test";
import { parseRouterSearch, stringifyRouterSearch, validateCurriculumSearch } from "./search";

describe("curriculum search parameters", () => {
  test.each(["2021", 2021])("preserves a 2021 deep link parsed as %p", (kurikulum) => {
    expect(validateCurriculumSearch({ kurikulum, mk: "MII21-1203" })).toEqual({
      kurikulum: "2021",
      mk: "MII21-1203",
    });
  });

  test("parses unquoted and legacy quoted curriculum editions as text", () => {
    expect(parseRouterSearch("?kurikulum=2026&mk=PACS262103")).toEqual({
      kurikulum: "2026",
      mk: "PACS262103",
    });
    expect(parseRouterSearch("?kurikulum=%222021%22&mk=MII21-1203")).toEqual({
      kurikulum: "2021",
      mk: "MII21-1203",
    });
  });

  test("stringifies numeric curriculum editions without quotes", () => {
    expect(stringifyRouterSearch({ kurikulum: "2026", mk: "PACS262103" })).toBe(
      "?kurikulum=2026&mk=PACS262103",
    );
    expect(stringifyRouterSearch({ kurikulum: "2021" })).toBe("?kurikulum=2021");
    expect(stringifyRouterSearch({ kurikulum: "2021 rev. 2023" })).toBe(
      "?kurikulum=2021%20rev.%202023",
    );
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
