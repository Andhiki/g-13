import { useLocale } from "@/useLocale";
import { RiListUnordered, RiNodeTree } from "@remixicon/react";
import { Tooltip } from "@/ui/tooltip";
import { Button } from "@/ui/button";

export function ViewSwitch({
  view,
  onViewChange,
}: {
  view: "map" | "list";
  onViewChange: (view: "map" | "list") => void;
}) {
  const { text } = useLocale();
  const label = text(view === "map" ? "Show list" : "Show map");
  const Icon = view === "map" ? RiListUnordered : RiNodeTree;

  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <Button.Root
          variant="neutral"
          mode="stroke"
          size="medium"
          iconOnly
          aria-pressed={view === "list"}
          aria-keyshortcuts="V"
          aria-label={label}
          onClick={() => onViewChange(view === "map" ? "list" : "map")}
        >
          <span className="flex" aria-hidden="true">
            <Icon className="size-5" />
          </span>
        </Button.Root>
      </Tooltip.Trigger>
      <Tooltip.Content size="xsmall" side="bottom">
        {label}
      </Tooltip.Content>
    </Tooltip.Root>
  );
}
