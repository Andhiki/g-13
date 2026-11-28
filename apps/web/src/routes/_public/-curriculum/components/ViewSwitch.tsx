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
  const label = view === "map" ? text("Tampilkan daftar") : text("Tampilkan peta");
  const Icon = view === "map" ? RiListUnordered : RiNodeTree;

  return (
    <Tooltip.Provider>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <Button.Root
            variant="neutral"
            mode="stroke"
            size="medium"
            iconOnly
            aria-pressed={view === "list"}
            aria-keyshortcuts="V"
            aria-label={text(label)}
            onClick={() => onViewChange(view === "map" ? "list" : "map")}
          >
            <span className="flex" aria-hidden="true">
              <Icon className="size-5" />
            </span>
          </Button.Root>
        </Tooltip.Trigger>
        <Tooltip.Content size="xsmall" side="bottom">
          {text(label)}
        </Tooltip.Content>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
}
