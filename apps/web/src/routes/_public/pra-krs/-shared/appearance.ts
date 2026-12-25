import type { PrerequisiteTiming } from "@g13/domain/curricula";
import type { EnumAppearance } from "@/curriculum/category-appearance";
import type { PrerequisiteGapStatus } from "./checks";
import type { HistoryStatus } from "./draft";

/** Appearance map for academic history statuses, following DESIGN.md tones. */
export const historyStatusAppearance: Record<HistoryStatus, EnumAppearance> = {
  passed: { label: "Passed", tone: "success" },
  in_progress: { label: "In progress", tone: "information" },
  not_passed: { label: "Previously taken, not passed", tone: "error" },
};

/** Appearance map for resolved prerequisite timing edges, matching DESIGN.md tones. */
export const prerequisiteTimingAppearance: Record<PrerequisiteTiming, EnumAppearance> = {
  before: { label: "Before", tone: "verified" },
  concurrent: { label: "Concurrent", tone: "highlighted" },
};

/** Appearance map for unmet prerequisite statuses shown in advisory warnings. */
export const prerequisiteGapAppearance: Record<PrerequisiteGapStatus, EnumAppearance> = {
  in_progress: { label: "In progress", tone: "information" },
  not_passed: { label: "Not passed", tone: "error" },
  missing: { label: "Not in history", tone: "warning" },
};
