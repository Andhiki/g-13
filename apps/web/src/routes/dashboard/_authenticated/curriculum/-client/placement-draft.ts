import { finalSemester } from "@g13/domain/curricula";
import type { Placement } from "@g13/domain/curricula";

/** A placement as the form edits it: numbers stay text until the form is submitted. */
export type PlacementDraft = Omit<Placement, "semester" | "credits" | "printedPage" | "pdfPage"> & {
  semester: string;
  credits: string;
  printedPage: string;
  pdfPage: string;
};

type NumberField = "semester" | "credits" | "printedPage" | "pdfPage";
export type PlacementErrors = Partial<Record<NumberField, string>>;

export const emptyPlacement: PlacementDraft = {
  section: "core",
  label: "Wajib",
  group: "Wajib",
  groupKind: "none",
  semester: "",
  semesterLabel: "",
  credits: "",
  prerequisiteRaw: "-",
  printedPage: "",
  pdfPage: "",
};

const text = (value: number | null) => (value === null ? "" : String(value));

export function placementDraft(placement: Placement): PlacementDraft {
  return {
    ...placement,
    semester: text(placement.semester),
    credits: text(placement.credits),
    printedPage: text(placement.printedPage),
    pdfPage: text(placement.pdfPage),
  };
}

/** The placement the draft describes, or the fields to fix. Empty numbers are unknown. */
export function placementFromDraft(
  draft: PlacementDraft,
): { placement: Placement } | { errors: PlacementErrors } {
  const errors: PlacementErrors = {};
  const number = (field: NumberField, min: number, max = Infinity) => {
    const value = draft[field].trim();
    if (value === "") return null;
    const parsed = Number(value);
    if (Number.isInteger(parsed) && parsed >= min && parsed <= max) return parsed;
    const range = max === Infinity ? `of at least ${min}` : `from ${min} to ${max}`;
    errors[field] = `Enter a whole number ${range}, or leave it empty.`;
    return null;
  };
  const placement = {
    ...draft,
    group: draft.group.trim(),
    semesterLabel: draft.semesterLabel.trim(),
    prerequisiteRaw: draft.prerequisiteRaw.trim(),
    semester: number("semester", 1, finalSemester),
    credits: number("credits", 0),
    printedPage: number("printedPage", 1),
    pdfPage: number("pdfPage", 1),
  };
  if (placement.semester !== null && placement.semesterLabel === "") {
    placement.semesterLabel = String(placement.semester);
  }
  return Object.keys(errors).length > 0 ? { errors } : { placement };
}
