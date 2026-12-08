import {
  RiApps2Line,
  RiBook2Line,
  RiCalendarScheduleLine,
  RiFlaskLine,
  RiMapPinLine,
  RiQuestionLine,
  type RemixiconComponentType,
} from "@remixicon/react";
import type { CourseCategory } from "@g13/domain/curricula";
import type { BadgeTone } from "@/ui/badge";

/** How one enum value looks everywhere it appears: its words, colour and icon (DESIGN.md). */
export type EnumAppearance = { label: string; tone: BadgeTone; Icon: RemixiconComponentType };

const required = { tone: "information", Icon: RiBook2Line } as const;
const interest = { tone: "feature", Icon: RiFlaskLine } as const;
const choice = { tone: "stable", Icon: RiApps2Line } as const;
const activity = { tone: "away", Icon: RiMapPinLine } as const;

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
  },
  "Slot pilihan": { label: "Slot pilihan", tone: "light", Icon: RiQuestionLine },
};
