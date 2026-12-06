import { Badge } from "@/ui/badge";
import type { EnumAppearance } from "../-client/curriculum-enums";

/** An enum value as a badge with its colour and icon (DESIGN.md). */
export function EnumBadge({ appearance: { label, tone, Icon } }: { appearance: EnumAppearance }) {
  return (
    <Badge.Root variant={tone} size="medium" className="max-w-full">
      <Icon aria-hidden="true" className="size-3 shrink-0" />
      <span className="truncate">{label}</span>
    </Badge.Root>
  );
}
