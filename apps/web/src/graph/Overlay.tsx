import { useLocale } from "../useLocale";
import { Typography } from "../ui/typography";
import { useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { motion as m, useReducedMotion } from "motion/react";
import { RiCloseLine, RiStackLine } from "@remixicon/react";
import { Button } from "../ui/button";
import { Drawer } from "../ui/drawer";
import { useKeyboardShortcuts } from "../ui/shortcuts";

const compactQuery = "(width < 1100px)";

function subscribeToCompactControls(onChange: () => void) {
  const query = window.matchMedia(compactQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

type PanelCopy = {
  title: string;
  description: string;
  openLabel: string;
  icon: typeof RiStackLine;
};
const defaultPanelCopy: PanelCopy = {
  title: "Curriculum",
  openLabel: "Choose curriculum",
  icon: RiStackLine,
  description: "Choose a curriculum version.",
};

function MapControlDrawerHeader({ copy }: { copy: PanelCopy }) {
  const { text, language } = useLocale();
  return (
    <div className="flex items-start gap-3 px-5 pt-2 pb-4">
      <div className="min-w-0 flex-1">
        <Drawer.Title asChild>
          <Typography as="h2" variant="label" color="strong">
            {text(copy.title)}
          </Typography>
        </Drawer.Title>
        <Drawer.Description asChild>
          <Typography as="p" variant="caption" color="muted" className="mt-1">
            {text(copy.description)}
          </Typography>
        </Drawer.Description>
      </div>
      <Drawer.Close asChild>
        <Button.Root
          data-drawer-no-drag=""
          variant="neutral"
          mode="ghost"
          size="medium"
          className="size-10 shrink-0 p-2.5"
          aria-label={text("closePanel", {
            name: text(copy.title).toLocaleLowerCase(language),
          })}
        >
          <RiCloseLine className="size-5" aria-hidden="true" />
        </Button.Root>
      </Drawer.Close>
    </div>
  );
}

function MapControlDrawer({
  children,
  copy,
  open,
  onOpenChange,
}: {
  children: ReactNode;
  copy: PanelCopy;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { text } = useLocale();
  const Icon = copy.icon;
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} side="bottom">
      <Drawer.Trigger asChild>
        <Button.Root
          variant="neutral"
          mode="stroke"
          size="medium"
          className="size-10 p-2.5"
          aria-label={text(copy.openLabel)}
          title={text(copy.openLabel)}
          aria-expanded={open}
          aria-keyshortcuts="F"
        >
          <Icon className="size-5" aria-hidden="true" />
        </Button.Root>
      </Drawer.Trigger>
      <Drawer.Content>
        <Drawer.Grip />
        <MapControlDrawerHeader copy={copy} />
        <div className="flex min-h-0 flex-col gap-5 overflow-y-auto overscroll-contain px-5 pb-5">
          {children}
        </div>
      </Drawer.Content>
    </Drawer.Root>
  );
}

function PanelToggleIcons({
  icon: Icon,
  open,
  reducedMotion,
}: {
  icon: typeof RiStackLine;
  open: boolean;
  reducedMotion: boolean | null;
}) {
  const transition = reducedMotion
    ? { duration: 0 }
    : { duration: 0.2, ease: [0.23, 1, 0.32, 1] as const };
  return (
    <>
      {[
        { ItemIcon: Icon, name: "toggle", active: !open },
        { ItemIcon: RiCloseLine, name: "close", active: open },
      ].map(({ ItemIcon, name, active }) => (
        <m.span
          key={name}
          initial={false}
          animate={{ opacity: active ? 1 : 0, scale: active ? 1 : 0.9 }}
          transition={transition}
          className="absolute flex size-5 items-center justify-center"
          aria-hidden="true"
        >
          <ItemIcon className="size-5" />
        </m.span>
      ))}
    </>
  );
}

function MapControlPanelBody({
  controlsId,
  open,
  reducedMotion,
  width,
  anchor,
  title,
  children,
}: {
  controlsId: string;
  open: boolean;
  reducedMotion: boolean | null;
  width: number;
  anchor: "top" | "bottom";
  title: string;
  children: ReactNode;
}) {
  const { text } = useLocale();
  // Mount the controls on first open: while closed they are invisible but still
  // measured on every map render (segmented-control indicators force layout).
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  return (
    <m.div
      id={controlsId}
      inert={!open}
      aria-hidden={!open}
      initial={false}
      animate={{ opacity: open ? 1 : 0 }}
      transition={{ duration: reducedMotion ? 0 : 0.1, delay: open && !reducedMotion ? 0.1 : 0 }}
      className={`relative flex flex-col gap-3 p-4 ${open ? "pointer-events-auto" : "pointer-events-none"}`}
      style={{ width }}
    >
      <Typography
        as="h2"
        variant="label"
        className={`m-0 pr-8 ${anchor === "bottom" ? "order-last" : ""}`}
      >
        {text(title)}
      </Typography>
      {mounted && children}
    </m.div>
  );
}

export function MapControlPanel({
  children,
  label,
  title,
  openLabel,
  icon,
  controlsId,
  shortcut,
  width = 300,
  anchor = "top",
  className,
  open,
  onOpenChange,
}: {
  children: ReactNode;
  label: string;
  title: string;
  openLabel?: string;
  icon: typeof RiStackLine;
  controlsId: string;
  shortcut?: string;
  width?: number;
  anchor?: "top" | "bottom";
  className: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { text, language } = useLocale();
  const toggle = useRef<HTMLButtonElement>(null);
  const reducedMotion = useReducedMotion();
  // Escape closes the panel while it is open, including from inside its fields;
  // selects in the panel take Escape first, and modals pause page shortcuts.
  useKeyboardShortcuts(
    open
      ? {
          escape: {
            run: () => {
              onOpenChange(false);
              toggle.current?.focus();
            },
            allowInInput: true,
          },
        }
      : {},
  );

  const toggleLabel =
    !open && openLabel
      ? text(openLabel)
      : text(open ? "closePanel" : "openPanel", {
          name: text(title).toLocaleLowerCase(language),
        });

  return (
    <section
      className={`pointer-events-none absolute right-0 z-20 ${className}`}
      style={{ width }}
      aria-label={text(label)}
    >
      <m.div
        aria-hidden="true"
        initial={false}
        animate={{
          clipPath: open
            ? "inset(0 0 0 0 round 10px)"
            : anchor === "bottom"
              ? `inset(calc(100% - 40px) 0 0 ${width - 40}px round 10px)`
              : `inset(0 0 calc(100% - 40px) ${width - 40}px round 10px)`,
        }}
        transition={reducedMotion ? { duration: 0 } : { duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
        className="absolute inset-0 rounded-10 bg-bg-white-0 shadow-regular-xs ring-1 ring-inset ring-stroke-soft-200"
      />
      <m.div
        aria-hidden="true"
        initial={false}
        animate={{ opacity: open ? 0 : 1 }}
        transition={reducedMotion ? { duration: 0 } : { duration: 0.1 }}
        className={`absolute right-0 ${anchor === "bottom" ? "bottom-0" : "top-0"} size-10 rounded-10 shadow-regular-xs ring-1 ring-inset ring-stroke-soft-200`}
      />
      <Button.Root
        ref={toggle}
        variant="neutral"
        mode="ghost"
        size="medium"
        className={`pointer-events-auto absolute right-0 ${anchor === "bottom" ? "bottom-0" : "top-0"} z-10 size-10 p-2.5`}
        aria-label={toggleLabel}
        title={!open && openLabel ? text(openLabel) : undefined}
        aria-expanded={open}
        aria-controls={controlsId}
        aria-keyshortcuts={shortcut}
        onClick={() => onOpenChange(!open)}
      >
        <PanelToggleIcons icon={icon} open={open} reducedMotion={reducedMotion} />
      </Button.Root>
      <MapControlPanelBody
        controlsId={controlsId}
        open={open}
        reducedMotion={reducedMotion}
        width={width}
        anchor={anchor}
        title={title}
      >
        {children}
      </MapControlPanelBody>
    </section>
  );
}

function OverlayControlsColumn({
  search,
  searchLeading,
  home,
  panelCopy,
  controlsLabel,
  compact,
  panelOpen,
  setPanelOpen,
  children,
}: {
  search: ReactNode;
  searchLeading?: ReactNode;
  home?: ReactNode;
  panelCopy: PanelCopy;
  controlsLabel: string;
  compact: boolean;
  panelOpen: boolean;
  setPanelOpen: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <div className="relative flex min-w-0 flex-1 basis-0 flex-col items-end gap-3 max-[1100px]:contents">
      <div className="flex min-h-10 w-[348px] items-center gap-2 max-[1100px]:order-1 max-[1100px]:w-full">
        {home && <div className="pointer-events-auto shrink-0 min-[1100px]:hidden">{home}</div>}
        {searchLeading && <div className="pointer-events-auto shrink-0">{searchLeading}</div>}
        <div className="pointer-events-auto min-w-0 flex-1 min-[1100px]:order-2">{search}</div>
        <div className="pointer-events-auto size-10 shrink-0 min-[1100px]:hidden">
          <MapControlDrawer
            copy={panelCopy}
            open={compact && panelOpen}
            onOpenChange={setPanelOpen}
          >
            {children}
          </MapControlDrawer>
        </div>
      </div>
      {!compact && (
        <MapControlPanel
          label={controlsLabel}
          title={panelCopy.title}
          openLabel={panelCopy.openLabel}
          icon={panelCopy.icon}
          controlsId="desktop-map-controls"
          shortcut="F"
          className={`${search || searchLeading ? "top-[52px]" : "top-0"} max-[1100px]:hidden`}
          open={panelOpen}
          onOpenChange={setPanelOpen}
        >
          {children}
        </MapControlPanel>
      )}
    </div>
  );
}

export function Overlay({
  navigation,
  search,
  searchLeading,
  viewControl,
  children,
  controlsLabel,
  home,
  panelCopy = defaultPanelCopy,
  shortcutDescription,
}: {
  navigation: ReactNode;
  search: ReactNode;
  searchLeading?: ReactNode;
  viewControl?: ReactNode;
  children: ReactNode;
  controlsLabel: string;
  home?: ReactNode;
  panelCopy?: PanelCopy;
  shortcutDescription?: string;
}) {
  const [panelOpen, setPanelOpen] = useState(false);
  useKeyboardShortcuts({
    f: { run: () => setPanelOpen((open) => !open), description: shortcutDescription },
  });

  const compact = useSyncExternalStore(
    subscribeToCompactControls,
    () => window.matchMedia(compactQuery).matches,
    () => false,
  );

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-[var(--app-header-height)] z-[9] h-28 bg-linear-to-b from-bg-white-0 from-40% via-bg-white-0/90 via-60% to-transparent max-[1100px]:h-32"
      />
      <div
        className={`pointer-events-none fixed inset-x-4 top-[calc(var(--app-header-height)+14px)] z-10 flex items-start text-text-strong-950 max-[1100px]:inset-x-3 max-[1100px]:top-[calc(var(--app-header-height)+12px)] max-[1100px]:flex-col max-[1100px]:gap-2 pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] ${!search && !searchLeading ? "min-[650px]:max-[1100px]:flex-row" : ""}`}
      >
        <div className="min-w-0 flex-1 basis-0 max-[1100px]:hidden">{home}</div>
        <div
          className={`pointer-events-auto flex min-h-10 shrink-0 items-center justify-center max-[1100px]:order-2 max-[1100px]:w-full ${!search && !searchLeading ? "min-[650px]:max-[1100px]:absolute min-[650px]:max-[1100px]:left-1/2 min-[650px]:max-[1100px]:w-[360px] min-[650px]:max-[1100px]:-translate-x-1/2" : ""}`}
        >
          {navigation}
        </div>
        <OverlayControlsColumn
          search={search}
          searchLeading={searchLeading}
          home={home}
          panelCopy={panelCopy}
          controlsLabel={controlsLabel}
          compact={compact}
          panelOpen={panelOpen}
          setPanelOpen={setPanelOpen}
        >
          {children}
        </OverlayControlsColumn>
      </div>
      {viewControl && (
        <div className="fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[max(1rem,env(safe-area-inset-bottom))] z-10 max-[1100px]:right-[max(0.75rem,env(safe-area-inset-right))] max-[1100px]:bottom-[max(0.75rem,env(safe-area-inset-bottom))]">
          {viewControl}
        </div>
      )}
    </>
  );
}
