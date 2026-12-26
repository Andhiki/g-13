import type { GroupKind, PlacementSection, PrerequisiteTiming } from "@g13/domain/curricula";
import { activity, choice, interest, required } from "@/curriculum/category-appearance";
import type { EnumAppearance } from "@/curriculum/category-appearance";

export const sectionAppearance: Record<PlacementSection, EnumAppearance> = {
  core: { label: "Core", ...required },
  interest: { label: "Interest", ...interest },
  elective: { label: "Elective", ...choice },
};

export const groupKindAppearance: Record<GroupKind, EnumAppearance> = {
  interest: { label: "Interest", ...interest },
  elective: { label: "Elective", ...choice },
  activity: { label: "Activity", ...activity },
  other: { label: "Other", tone: "light" },
  none: { label: "None", tone: "light" },
};

/** Chip tints for a prerequisite edge of each timing. */
export const timingChipTint: Record<PrerequisiteTiming, string> = {
  before: "bg-verified-lighter text-verified-dark data-highlighted:bg-verified-light",
  concurrent: "bg-highlighted-lighter text-highlighted-dark data-highlighted:bg-highlighted-light",
};

/** States derived from data that ask a moderator to act. */
export const textOnlyAppearance: EnumAppearance = {
  label: "Text only",
  tone: "warning",
};
export const notLinkedAppearance: EnumAppearance = {
  label: "Not linked",
  tone: "warning",
};
