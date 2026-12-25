import { Badge } from "@/ui/badge";
import type { BadgeTone } from "@/ui/badge";

export type EnumAppearance = { label: string; tone: BadgeTone };

/** An enum value as a badge with its colour (DESIGN.md). */
export function EnumBadge({ appearance: { label, tone } }: { appearance: EnumAppearance }) {
  return (
    <Badge.Root variant={tone} size="medium" className="max-w-full shrink-0">
      <span className="truncate">{label}</span>
    </Badge.Root>
  );
}

const recordStatusAppearance = {
  active: { label: "Active", tone: "success" },
  deleted: { label: "Deleted", tone: "error" },
} as const satisfies Record<"active" | "deleted", EnumAppearance>;

export function RecordStatusBadge({ deleted }: { deleted: boolean }) {
  return <EnumBadge appearance={recordStatusAppearance[deleted ? "deleted" : "active"]} />;
}
