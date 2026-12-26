import type { CourseCategory } from "@g13/domain/curricula";
import type { BadgeTone } from "@/ui/badge";

/** How one enum value looks everywhere it appears: its words and colour (DESIGN.md). */
export type EnumAppearance = { label: string; tone: BadgeTone };

// One colour per meaning, shared across enums (DESIGN.md): required work is information,
// interest work is feature, open choices are stable, activities are away.
export const required = { tone: "information" } as const;
export const interest = { tone: "feature" } as const;
export const choice = { tone: "stable" } as const;
export const activity = { tone: "away" } as const;

/** The document's category labels stay as printed; their colour says which family they are. */
export const categoryAppearance: Record<CourseCategory, EnumAppearance> = {
  Wajib: { label: "Wajib", ...required },
  "Wajib terjadwal (W)": { label: "Wajib terjadwal (W)", ...required },
  "Wajib minat (WM)": { label: "Wajib minat (WM)", ...interest },
  "Pilihan bebas (P)": { label: "Pilihan bebas (P)", ...choice },
  "Pilihan terjadwal (P)": { label: "Pilihan terjadwal (P)", ...choice },
  "Mata kuliah pilihan": { label: "Mata kuliah pilihan", ...choice },
  "Pilihan agama": { label: "Pilihan agama", ...choice },
  "Aktivitas di luar program studi": { label: "Aktivitas di luar program studi", ...activity },
  "Slot pilihan": { label: "Slot pilihan", tone: "light" },
};
