import { useEffect, useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import { RiCloseLine } from "@remixicon/react";
import type { RemixiconComponentType } from "@remixicon/react";
import { formatAbsoluteTime, formatRelativeTime } from "@/date-format";
import { Button } from "@/ui/button";
import { CompactButton } from "@/ui/compact-button";
import { Drawer } from "@/ui/drawer";
import { FancyButton } from "@/ui/fancy-button";
import { useMediaQuery } from "@/ui/media-query";
import { Skeleton } from "@/ui/skeleton";
import { Typography } from "@/ui/typography";

export const desktopInspectorQuery = "(min-width: 80rem)";

export function AdminInspectorLayout({
  title,
  desktopOpen,
  pending = false,
  mobileOpen,
  onMobileOpenChange,
  details,
  children,
}: {
  title: string;
  desktopOpen: boolean;
  /** The list is loading; the open inspector shows a skeleton instead of closing. */
  pending?: boolean;
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
  details: ReactNode;
  children: ReactNode;
}) {
  const desktop = useMediaQuery(desktopInspectorQuery, null) ?? true;
  const content = pending ? <AdminInspectorSkeleton title={title} /> : details;
  // Mount the drawer closed so one that starts open, from a linked record, still slides in.
  const [entered, setEntered] = useState(false);
  // The drawer must first render closed so it can slide in.
  // react-doctor-disable-next-line react-doctor/no-initialize-state
  useEffect(() => setEntered(true), []); // oxlint-disable-line react/set-state-in-effect -- see above

  return (
    <div
      data-inspector-open={desktopOpen}
      className="group/inspector relative flex min-h-0 flex-1 [--inspector-width:320px]"
    >
      {/* Reveal the fixed-width inspector by moving only the list’s adjoining edge. */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-bg-white-0 xl:absolute xl:z-10 xl:inset-y-0 xl:start-0 xl:end-0 xl:motion-safe:transition-[inset-inline-end] xl:motion-safe:duration-200 xl:motion-safe:ease-out motion-reduce:transition-none xl:group-data-[inspector-open=true]/inspector:end-(--inspector-width)">
        {children}
      </div>
      {desktop ? (
        <div
          inert={!desktopOpen}
          className="absolute inset-y-0 end-0 hidden w-(--inspector-width) xl:block"
        >
          {content}
        </div>
      ) : (
        <Drawer.Root
          open={entered && mobileOpen && !!content}
          onOpenChange={onMobileOpenChange}
          side="bottom"
        >
          <Drawer.Content
            aria-describedby={undefined}
            className="h-[min(85dvh,40rem)] [&>div>aside]:min-h-0 [&>div>aside]:w-full [&>div>aside]:flex-1 [&>div>aside]:border-0"
          >
            <Drawer.Grip />
            <Drawer.Title className="sr-only">{title}</Drawer.Title>
            <Drawer.Close asChild>
              <CompactButton
                data-drawer-no-drag=""
                className="absolute top-3 right-3 z-10"
                aria-label="Close inspector"
              >
                <RiCloseLine aria-hidden="true" />
              </CompactButton>
            </Drawer.Close>
            {content}
          </Drawer.Content>
        </Drawer.Root>
      )}
    </div>
  );
}

function AdminInspectorSkeleton({ title }: { title: string }) {
  return (
    <AdminInspectorPanel title={title} ariaLabel={`Loading ${title.toLowerCase()}`}>
      <div role="status" aria-busy="true" className="space-y-5">
        <span className="sr-only">Loading</span>
        <div aria-hidden="true" className="space-y-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
        </div>
        <div aria-hidden="true" className="space-y-3">
          <div className="grid grid-cols-[76px_minmax(0,1fr)] gap-2">
            <Skeleton className="h-3 w-14" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <div className="grid grid-cols-[76px_minmax(0,1fr)] gap-2">
            <Skeleton className="h-3 w-14" />
            <Skeleton className="h-3 w-2/3" />
          </div>
          <div className="grid grid-cols-[76px_minmax(0,1fr)] gap-2">
            <Skeleton className="h-3 w-14" />
            <Skeleton className="h-3 w-2/5" />
          </div>
        </div>
      </div>
    </AdminInspectorPanel>
  );
}

export function AdminInspectorPanel({
  title,
  ariaLabel,
  footer,
  footerClassName = "p-3",
  children,
}: {
  title: string;
  ariaLabel: string;
  footer?: ReactNode;
  footerClassName?: string;
  children: ReactNode;
}) {
  return (
    <aside
      id="moderation-inspector"
      aria-label={ariaLabel}
      className="flex h-full w-full flex-col overflow-hidden border-s border-stroke-soft-200 bg-bg-white-0"
    >
      <div className="flex h-11 shrink-0 items-center border-b border-stroke-soft-200 px-4 text-label-xs">
        {title}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="space-y-5 p-4">{children}</div>
      </div>
      {footer ? (
        <section
          className={`shrink-0 border-t border-stroke-soft-200${footerClassName ? ` ${footerClassName}` : ""}`}
        >
          {footer}
        </section>
      ) : null}
    </aside>
  );
}

export function AdminInspectorHeader({
  title,
  subtitle,
  badge,
}: {
  title: string;
  subtitle?: string;
  badge?: ReactNode;
}) {
  return (
    <div>
      <div className="flex items-start justify-between gap-2">
        <Typography as="h2" variant="label" className="min-w-0 break-words">
          {title}
        </Typography>
        {badge}
      </div>
      {subtitle && (
        <Typography variant="caption" color="muted" className="mt-1 block break-words">
          {subtitle}
        </Typography>
      )}
    </div>
  );
}

export function AdminInspectorMeta({ children }: { children: ReactNode }) {
  return <dl className="space-y-2.5 text-paragraph-xs">{children}</dl>;
}

export function AdminInspectorMetaRow({
  label,
  title,
  valueClassName,
  children,
}: {
  label: string;
  title?: string;
  valueClassName?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[76px_minmax(0,1fr)] gap-2">
      <dt className="text-text-sub-600">{label}</dt>
      <dd title={title} className={valueClassName}>
        {children}
      </dd>
    </div>
  );
}

export function AdminInspectorTimeRow({
  label,
  date,
  empty = "—",
}: {
  label: string;
  date: Date | null;
  empty?: string;
}) {
  const ms = date?.getTime();
  return (
    <AdminInspectorMetaRow
      label={label}
      valueClassName="tabular-nums"
      title={ms !== undefined ? formatAbsoluteTime(ms, "en") : undefined}
    >
      {ms !== undefined ? formatRelativeTime(ms, "en") : empty}
    </AdminInspectorMetaRow>
  );
}

type AdminInspectorAction = {
  label: string;
  Icon: RemixiconComponentType;
  tone: "primary" | "neutral" | "error";
  onClick: ComponentProps<"button">["onClick"];
};

/** The inspector footer's action row: equal-width buttons, one style per tone. */
export function AdminInspectorActions({ actions }: { actions: AdminInspectorAction[] }) {
  return (
    <div className="grid auto-cols-fr grid-flow-col gap-2">
      {actions.map(({ label, Icon, tone, onClick }) =>
        tone === "primary" ? (
          <FancyButton.Root key={label} size="small" compact className="w-full" onClick={onClick}>
            <Icon className="size-3.5" />
            {label}
          </FancyButton.Root>
        ) : (
          <Button.Root
            key={label}
            size="small"
            variant={tone}
            mode={tone === "error" ? "lighter" : "stroke"}
            compact
            className="w-full"
            onClick={onClick}
          >
            <Icon className="size-3.5" />
            {label}
          </Button.Root>
        ),
      )}
    </div>
  );
}
