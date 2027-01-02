import { useState } from "react";
import { RiKeyboardLine } from "@remixicon/react";
import { Button } from "@/ui/button";
import { Kbd } from "@/ui/kbd";
import { Popover } from "@/ui/popover";
import { shortcuts } from "@/ui/shortcuts";
import { Typography } from "@/ui/typography";

type ListedShortcut = ReturnType<typeof shortcuts.list>[number];

/** Lists the queue's keyboard shortcuts. Hidden where a page has no keyboard to press. */
export function ReviewShortcuts() {
  const [listed, setListed] = useState<ListedShortcut[]>([]);
  return (
    <Popover.Root
      onOpenChange={(open) => {
        if (open) setListed(shortcuts.list().filter(({ description }) => description));
      }}
    >
      <Popover.Trigger asChild>
        <Button.Root
          size="xsmall"
          variant="neutral"
          mode="ghost"
          iconOnly
          className="size-7 shrink-0 max-lg:hidden pointer-coarse:hidden"
          aria-label="Keyboard shortcuts"
          title="Keyboard shortcuts"
        >
          <RiKeyboardLine className="size-4 text-text-sub-600" />
        </Button.Root>
      </Popover.Trigger>
      <Popover.Content align="end" sideOffset={6} aria-label="Keyboard shortcuts" className="p-3">
        <dl className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1.5">
          {listed.map(({ keys, hint, description }) => (
            <div key={keys} className="col-span-2 grid grid-cols-subgrid items-center">
              <Typography as="dt" variant="caption" color="muted">
                {description}
              </Typography>
              <dd className="flex justify-self-end">
                <Kbd.Root>{hint}</Kbd.Root>
              </dd>
            </div>
          ))}
        </dl>
      </Popover.Content>
    </Popover.Root>
  );
}
