import {
  RiApps2Line,
  RiArrowRightLine,
  RiBook2Line,
  RiCalendarScheduleLine,
  RiFlaskLine,
  RiLinksLine,
  RiMapPinLine,
  RiQuestionLine,
  RiSubtractLine,
  RiTeamLine,
  type RemixiconComponentType,
} from "@remixicon/react";
import type {
  CourseCategory,
  GroupKind,
  PlacementSection,
  PrerequisiteTiming,
} from "@g13/domain/curricula";
import { Badge, type BadgeTone } from "@/ui/badge";

/** How one enum value looks everywhere it appears: its words, colour and icon. */
export type EnumAppearance = { label: string; tone: BadgeTone; Icon: RemixiconComponentType };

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

/** The document's category labels stay as printed; their colour says which family they are. */
export const categoryAppearance: Record<CourseCategory, EnumAppearance> = {
  Wajib: { label: "Wajib", ...required },
  "Wajib terjadwal (W)": {
    label: "Wajib terjadwal (W)",
    ...required,
    Icon: RiCalendarScheduleLine,
  },
  "Wajib minat (WM)": { label: "Wajib minat (WM)", ...interest },
  "Pilihan bebas (P)": { label: "Pilihan bebas (P)", ...choice },
  "Pilihan terjadwal (P)": {
    label: "Pilihan terjadwal (P)",
    ...choice,
    Icon: RiCalendarScheduleLine,
  },
  "Mata kuliah pilihan": { label: "Mata kuliah pilihan", ...choice },
  "Pilihan agama": { label: "Pilihan agama", ...choice },
  "Aktivitas di luar program studi": {
    label: "Aktivitas di luar program studi",
    ...activity,
    Icon: RiMapPinLine,
  },
  "Slot pilihan": { label: "Slot pilihan", tone: "light", Icon: RiQuestionLine },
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

/** Chip tints for relation fields whose links all share one enum value, keyed by tone. */
export const chipTint: Partial<Record<BadgeTone, string>> = {
  verified: "bg-verified-lighter text-verified-dark data-highlighted:bg-verified-light",
  highlighted: "bg-highlighted-lighter text-highlighted-dark data-highlighted:bg-highlighted-light",
};

export function EnumBadge({ appearance: { label, tone, Icon } }: { appearance: EnumAppearance }) {
  return (
    <Badge.Root variant={tone} size="medium" className="max-w-full">
      <Icon aria-hidden="true" className="size-3 shrink-0" />
      <span className="truncate">{label}</span>
    </Badge.Root>
  );
}
