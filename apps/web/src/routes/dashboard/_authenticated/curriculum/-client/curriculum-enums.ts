import {
  RiApps2Line,
  RiErrorWarningLine,
  RiLinkUnlinkM,
  RiArrowRightLine,
  RiBook2Line,
  RiFlaskLine,
  RiLinksLine,
  RiQuestionLine,
  RiSubtractLine,
  RiTeamLine,
} from "@remixicon/react";
import type { GroupKind, PlacementSection, PrerequisiteTiming } from "@g13/domain/curricula";
import { categoryAppearance, type EnumAppearance } from "@/curriculum/category-appearance";

export { categoryAppearance, type EnumAppearance };

// One colour per meaning, shared across enums (DESIGN.md): required work is information,
// interest work is feature, open choices are stable, activities are away.
const required = { tone: "information", Icon: RiBook2Line } as const;
const interest = { tone: "feature", Icon: RiFlaskLine } as const;
const choice = { tone: "stable", Icon: RiApps2Line } as const;
const activity = { tone: "away", Icon: RiTeamLine } as const;

export const sectionAppearance: Record<PlacementSection, EnumAppearance> = {
  core: { label: "Core", ...required },
  interest: { label: "Interest", ...interest },
  elective: { label: "Elective", ...choice },
};

export const groupKindAppearance: Record<GroupKind, EnumAppearance> = {
  interest: { label: "Interest", ...interest },
  elective: { label: "Elective", ...choice },
  activity: { label: "Activity", ...activity },
  other: { label: "Other", tone: "light", Icon: RiQuestionLine },
  none: { label: "None", tone: "light", Icon: RiSubtractLine },
};

export const timingAppearance: Record<PrerequisiteTiming, EnumAppearance> = {
  before: { label: "Before", tone: "verified", Icon: RiArrowRightLine },
  concurrent: { label: "Same semester", tone: "highlighted", Icon: RiLinksLine },
};

/** Chip tints for a prerequisite edge of each timing, matching its badge tone. */
export const timingChipTint: Record<PrerequisiteTiming, string> = {
  before: "bg-verified-lighter text-verified-dark data-highlighted:bg-verified-light",
  concurrent: "bg-highlighted-lighter text-highlighted-dark data-highlighted:bg-highlighted-light",
};

/** States derived from data that ask a moderator to act. */
export const textOnlyAppearance: EnumAppearance = {
  label: "Text only",
  tone: "warning",
  Icon: RiErrorWarningLine,
};
export const notLinkedAppearance: EnumAppearance = {
  label: "Not linked",
  tone: "warning",
  Icon: RiLinkUnlinkM,
};
