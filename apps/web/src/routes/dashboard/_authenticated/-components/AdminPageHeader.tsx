import type { ReactNode } from "react";
import { RiLayoutLeftLine, RiLayoutRightLine } from "@remixicon/react";
import { Button } from "@/ui/button";
import { Typography } from "@/ui/typography";
import { useAdminLayout } from "./AdminLayoutContext";
import { NotificationsPopover } from "./NotificationsPopover";
import { MobileModerationMenu } from "./ModerationNavigation";

export function AdminPageHeader({ title, action }: { title: string; action?: ReactNode }) {
  const { isSidebarOpen, setIsSidebarOpen } = useAdminLayout();

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-stroke-soft-200 px-3">
      <div className="flex min-w-0 items-center gap-2">
        <MobileModerationMenu />
        <Button.Root
          size="xsmall"
          variant="neutral"
          mode="ghost"
          iconOnly
          active={isSidebarOpen}
          className="hidden size-7 shrink-0 md:inline-flex"
          aria-label={isSidebarOpen ? "Hide sidebar" : "Show sidebar"}
          title={isSidebarOpen ? "Hide sidebar" : "Show sidebar"}
          aria-expanded={isSidebarOpen}
          aria-controls="moderation-sidebar"
          onClick={() => setIsSidebarOpen((open) => !open)}
        >
          <RiLayoutLeftLine className="size-4 text-text-sub-600" />
        </Button.Root>
        <Typography as="h1" variant="label" className="min-w-0">
          <span className="block truncate px-1">{title}</span>
        </Typography>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {action}
        <div className="md:hidden">
          <NotificationsPopover side="bottom" />
        </div>
      </div>
    </header>
  );
}

export function DetailsToggleButton({
  available,
  visible,
  onToggle,
}: {
  available: boolean;
  visible: boolean;
  onToggle: () => void;
}) {
  return (
    <Button.Root
      size="xsmall"
      variant="neutral"
      mode="ghost"
      iconOnly
      active={visible}
      className="hidden size-7 shrink-0 xl:inline-flex"
      disabled={!available}
      aria-label={visible ? "Hide details" : "Show details"}
      title={visible ? "Hide details" : "Show details"}
      aria-expanded={visible}
      aria-controls="moderation-inspector"
      onClick={onToggle}
    >
      <RiLayoutRightLine className="size-4 text-text-sub-600" />
    </Button.Root>
  );
}
