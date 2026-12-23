import { searchText as text } from "@/search";
import { exposureValues } from "./exposure";
import type { Exposure } from "./exposure";

export type RoadmapSearch = {
  kurikulum?: string;
  minat?: string;
  iup?: "ya" | "tidak";
  paparan?: Exposure;
  magang?: "ya" | "tidak";
  durasi?: string;
  lulus: 7 | 8;
  semesterPaparan: 6 | 7;
  ganti?: Record<string, string>;
  langkah?: string;
  hasil?: true;
};
const yesNo = (value: unknown) => (value === "ya" || value === "tidak" ? value : undefined);
const exposure = (value: unknown): Exposure | undefined => exposureValues.find((x) => x === value);

/**
 * The roadmap's URL, checked for shape only. Whether the curriculum, interest, internship
 * tier and replacements exist is known once the catalog loads; `planningInput` checks them.
 */
export function validateRoadmapSearch(input: Record<string, unknown>): RoadmapSearch {
  const kurikulum = text(input.kurikulum);
  const iup = yesNo(input.iup);
  const magang = yesNo(input.magang);
  const ganti: Record<string, string> = {};
  if (kurikulum && input.ganti && typeof input.ganti === "object" && !Array.isArray(input.ganti)) {
    for (const [from, to] of Object.entries(input.ganti).slice(0, 50)) {
      if (typeof to === "string" && to !== from) ganti[from] = to;
    }
  }
  return {
    kurikulum,
    minat: kurikulum ? text(input.minat) : undefined,
    iup,
    paparan: kurikulum && iup === "ya" ? exposure(input.paparan) : undefined,
    magang,
    durasi: kurikulum && magang === "ya" ? text(input.durasi) : undefined,
    lulus: input.lulus === 7 || input.lulus === "7" ? 7 : 8,
    semesterPaparan: input.semesterPaparan === 7 || input.semesterPaparan === "7" ? 7 : 6,
    ganti: Object.keys(ganti).length ? ganti : undefined,
    langkah: typeof input.langkah === "string" ? input.langkah : undefined,
    hasil: input.hasil === true || input.hasil === "true" ? true : undefined,
  };
}

/**
 * Drops default target and exposure parameters from the URL while no curriculum is selected,
 * so `/roadmap` renders directly without redirecting to `?lulus=8&semesterPaparan=6`. Once a
 * curriculum is chosen, explicit selections (including `lulus=8`) stay in shared links.
 */
export function stripDefaultRoadmapSearch({
  search,
  next,
}: {
  search: RoadmapSearch;
  next: (search: RoadmapSearch) => RoadmapSearch;
}): RoadmapSearch {
  const result = next(search);
  if (result.kurikulum) return result;
  return {
    ...result,
    ...(result.lulus === 8 ? { lulus: undefined } : null),
    ...(result.semesterPaparan === 6 ? { semesterPaparan: undefined } : null),
  };
}
