import { lazy, useRef, useState } from "react";
import { RiSearchLine } from "@remixicon/react";
import { Button } from "@/ui/button";
import { DeferredContent } from "@/ui/deferred-content";
import { Kbd } from "@/ui/kbd";
import { useKeyboardShortcuts, useShortcutHint } from "@/ui/shortcuts";
import { useLocale } from "@/useLocale";

const loadGlobalSearchPalette = () =>
  import("./GlobalSearchPalette").then((module) => ({
    default: module.GlobalSearchPalette,
  }));

const GlobalSearchPalette = lazy(loadGlobalSearchPalette);

type PaletteState = "unmounted" | "open" | "closed";

/**
 * Header trigger and `Cmd/Ctrl+K` shortcut for the unified global search palette.
 * The palette UI and search indexes load only on demand so initial `/` stays lean.
 */
export function GlobalSearch() {
  const { text } = useLocale();
  const [paletteState, setPaletteState] = useState<PaletteState>("unmounted");
  const open = paletteState === "open";
  const compactTriggerRef = useRef<HTMLButtonElement>(null);
  const wideTriggerRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const searchHint = useShortcutHint("mod+k");

  const visibleTrigger = () =>
    window.matchMedia("(min-width: 1024px)").matches
      ? wideTriggerRef.current
      : compactTriggerRef.current;

  const openPalette = (source?: HTMLElement | null) => {
    returnFocusRef.current = source ?? visibleTrigger();
    setPaletteState("open");
  };

  useKeyboardShortcuts({
    "mod+k": {
      run: () => {
        const active =
          document.activeElement instanceof HTMLElement ? document.activeElement : null;
        openPalette(active && active !== document.body ? active : visibleTrigger());
      },
      description: "Search everything",
      allowInInput: false,
    },
  });

  const sharedTriggerProps = {
    variant: "neutral" as const,
    mode: "stroke" as const,
    size: "medium" as const,
    "aria-label": text("Search everything"),
    title: `${text("Search everything")} (${searchHint.text})`,
    "aria-haspopup": "dialog" as const,
    "aria-keyshortcuts": searchHint.ariaKeyshortcuts,
    "aria-expanded": open,
    onPointerEnter: () => void loadGlobalSearchPalette(),
    onFocus: () => void loadGlobalSearchPalette(),
  };

  return (
    <>
      <Button.Root
        ref={compactTriggerRef}
        iconOnly
        className="lg:hidden"
        onClick={() => openPalette(compactTriggerRef.current)}
        {...sharedTriggerProps}
      >
        <RiSearchLine aria-hidden="true" className="size-4 shrink-0" />
      </Button.Root>
      <Button.Root
        ref={wideTriggerRef}
        compact
        className="hidden lg:inline-flex"
        onClick={() => openPalette(wideTriggerRef.current)}
        {...sharedTriggerProps}
      >
        <RiSearchLine aria-hidden="true" className="size-4 shrink-0" />
        <span>{text("Search")}</span>
        <Kbd.Root aria-hidden="true">{searchHint.text}</Kbd.Root>
      </Button.Root>
      {paletteState !== "unmounted" && (
        <DeferredContent fallback={null}>
          <GlobalSearchPalette
            open={open}
            onOpenChange={(nextOpen) => setPaletteState(nextOpen ? "open" : "closed")}
            returnFocusRef={returnFocusRef}
          />
        </DeferredContent>
      )}
    </>
  );
}
