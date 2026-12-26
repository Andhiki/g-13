import { searchText as text } from "@/search";
import { exposureValues } from "./exposure";
import type { Exposure } from "./exposure";

/** Passed, not taken yet, or taken without passing. */
export type CourseStanding = boolean | "taken";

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
  /** The semester the student is in; absent for a plan from semester 1. */
  semester?: number;
  /** Courses that differ from what `semester` implies: passed early, or not passed. */
  selesai?: Record<string, CourseStanding>;
  langkah?: string;
  hasil?: true;
  tampilan?: "daftar";
};

declare module "@tanstack/react-router" {
  interface HistoryState {
    /** The course open on the roadmap. Kept out of the URL so a shared link is only the plan. */
    roadmapCourse?: string;
  }
}

/**
 * Saves the visitor's edited roadmap and moves the URL to it, as a new history entry by default.
 * `course` stays open on the edited roadmap.
 */
export type UpdateRoadmap = (
  next: RoadmapSearch,
  options?: { replace?: boolean; course?: string },
) => void;
const yesNo = (value: unknown) => (value === "ya" || value === "tidak" ? value : undefined);
const standing = (value: unknown): CourseStanding | undefined =>
  typeof value === "boolean" || value === "taken" ? value : undefined;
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
  const current = Number(text(input.semester));
  const semester = [2, 3, 4, 5, 6, 7, 8].find((term) => term === current);
  const selesai: Record<string, CourseStanding> = {};
  if (
    kurikulum &&
    semester &&
    input.selesai &&
    typeof input.selesai === "object" &&
    !Array.isArray(input.selesai)
  ) {
    for (const [id, value] of Object.entries(input.selesai).slice(0, 150)) {
      const known = standing(value);
      if (known !== undefined) selesai[id] = known;
    }
  }
  return {
    kurikulum,
    minat: kurikulum ? text(input.minat) : undefined,
    iup,
    paparan: kurikulum && iup === "ya" ? exposure(input.paparan) : undefined,
    magang,
    durasi: kurikulum && magang === "ya" ? text(input.durasi) : undefined,
    lulus: (input.lulus === 7 || input.lulus === "7") && semester !== 8 ? 7 : 8,
    semesterPaparan: input.semesterPaparan === 7 || input.semesterPaparan === "7" ? 7 : 6,
    ganti: Object.keys(ganti).length ? ganti : undefined,
    semester,
    selesai: Object.keys(selesai).length ? selesai : undefined,
    langkah: typeof input.langkah === "string" ? input.langkah : undefined,
    hasil: input.hasil === true || input.hasil === "true" ? true : undefined,
    tampilan: input.tampilan === "daftar" ? "daftar" : undefined,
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
