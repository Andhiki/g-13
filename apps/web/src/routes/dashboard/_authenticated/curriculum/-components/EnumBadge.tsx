import { Badge } from "@/ui/badge";
import type { EnumAppearance } from "../-client/curriculum-enums";

/** An enum value as a badge with its colour (DESIGN.md). */
export function EnumBadge({ appearance: { label, tone } }: { appearance: EnumAppearance }) {
  return (
    <Badge.Root variant={tone} size="medium" className="max-w-full">
      <span className="truncate">{label}</span>
    </Badge.Root>
  );
}
