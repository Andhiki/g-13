import { useCallback, useDeferredValue, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { RiArrowLeftLine } from "@remixicon/react";
import { Link } from "@tanstack/react-router";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs";
import { animate, motion as m, useMotionValue, useReducedMotion } from "motion/react";
import { useLocale } from "@/useLocale";
import { AlumniDirectoryLoading } from "./AlumniDirectoryLoading";
import { useKeyboardShortcuts, useShortcutHint } from "@/ui/shortcuts";
import { EmptyState } from "@/ui/empty-state";
import { SearchField } from "@/ui/search-field";
import { useUrlQuery } from "@/ui/use-url-query";
import { Typography } from "@/ui/typography";
import { AlumniDirectoryCard } from "./AlumniDirectoryCard";
import { filterAlumni } from "@/server/alumni/directory";
import type { AlumniDirectoryData } from "@/server/alumni/directory";
import { useAlumniDirectory } from "../-client/useAlumniDirectory";
import { Route } from "../../alumni_.all";
import { StatusPage } from "../../../-StatusPage";
import { Button as ButtonPrimitive } from "@ui-sdk/react/button";

const allBatches = "semua";
const tabClassName =
  "relative shrink-0 whitespace-nowrap border-b-2 border-transparent px-4 py-3 text-label-sm text-text-sub-600 transition-colors hover:text-text-strong-950 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary-base data-selected:border-primary-base data-selected:text-text-strong-950";
const letterOf = (name: string) => name[0]?.toLocaleUpperCase("id") ?? "#";

const TICK_SCALES = [1, 0.833, 0.667] as const;
const TICK_OPACITIES = ["1", "0.7", "0.5"] as const;

export function AlumniDirectory({ initialData }: { initialData: AlumniDirectoryData | null }) {
  const directory = useAlumniDirectory(initialData);
  if (directory.status === "loading") return <AlumniDirectoryLoading />;
  if (directory.status === "unavailable") {
    return <StatusPage kind="error" reset={directory.reload} />;
  }
  return <AlumniDirectoryResults data={directory.data} />;
}

function AlumniDirectoryResults({ data }: { data: AlumniDirectoryData }) {
  const { text } = useLocale("alumni");
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [query, setQuery] = useUrlQuery("/alumni/all", search.q ?? "", (q) => {
    void navigate({
      search: (previous) => ({ ...previous, q }),
      replace: true,
      resetScroll: false,
    });
  });
  const batch = data.batches.find((year) => year === search.angkatan);
  const setBatch = (value: string | null) => {
    void navigate({
      search: (previous) => ({
        ...previous,
        angkatan: data.batches.find((year) => String(year) === value),
      }),
      replace: true,
      resetScroll: false,
    });
  };
  const tab = batch === undefined ? allBatches : String(batch);
  const searchRef = useRef<HTMLInputElement>(null);
  const stickyMarkerRef = useRef<HTMLDivElement>(null);
  const searchSectionRef = useRef<HTMLElement>(null);
  const [isSticky, setIsSticky] = useState(false);
  const reducedMotion = useReducedMotion();
  useKeyboardShortcuts({
    "/": { run: () => searchRef.current?.focus(), description: "Search alumni" },
  });
  const searchHint = useShortcutHint("/");

  useEffect(() => {
    const update = () => {
      const marker = stickyMarkerRef.current;
      const section = searchSectionRef.current;
      if (marker && section) {
        setIsSticky(marker.getBoundingClientRect().top < section.getBoundingClientRect().top);
      }
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  // Keystrokes stay responsive on mobile; the heavy list re-renders behind them.
  const deferredQuery = useDeferredValue(query);

  const filtered = filterAlumni(data.items, {
    batch,
    query: deferredQuery,
  });

  const listRef = useRef<HTMLUListElement>(null);
  const letters = [...new Set(filtered.map((item) => letterOf(item.name)))];

  return (
    <main className="min-h-[calc(100dvh-var(--app-header-height))] bg-bg-white-0 px-5 py-8 text-text-strong-950 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-6xl">
        <header className="max-w-2xl">
          <Link
            to="/alumni"
            className="inline-flex items-center gap-1.5 rounded text-label-sm text-text-sub-600 transition hover:text-text-strong-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-base"
          >
            <RiArrowLeftLine aria-hidden="true" className="size-4" />
            {text("Back to alumni")}
          </Link>
          <Typography as="h1" className="sr-only">
            {text("All alumni")}
          </Typography>
        </header>

        <Tabs value={tab} onValueChange={setBatch}>
          <div ref={stickyMarkerRef} aria-hidden="true" className="relative top-3" />
          <section
            ref={searchSectionRef}
            aria-label={text("Filter alumni")}
            className="sticky top-[var(--app-header-height)] z-30 mt-3 py-3"
          >
            <m.div
              className="relative mx-auto"
              initial={false}
              // Scaling would distort the search field's text and border.
              // react-doctor-disable-next-line react-doctor/no-layout-property-animation
              animate={{ width: isSticky ? "90%" : "100%" }}
              transition={reducedMotion ? { duration: 0 } : { duration: 0.12, ease: "easeOut" }}
            >
              <SearchField
                size="hero"
                inputRef={searchRef}
                label={text("Search alumni")}
                placeholder={text("Search name, organisation, or role")}
                clearLabel={text("Clear search")}
                hint={searchHint.text}
                value={query}
                onValueChange={setQuery}
              />
            </m.div>
          </section>
          <TabsList
            aria-label={text("Class")}
            className="mt-5 flex w-full overflow-x-auto border-b border-stroke-soft-200 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <TabsTab value={allBatches} className={tabClassName}>
              {text("All")}
            </TabsTab>
            {data.batches.map((year) => (
              <TabsTab key={year} value={String(year)} className={tabClassName}>
                {text("Class of {{v0}}", { v0: String(year) })}
              </TabsTab>
            ))}
          </TabsList>
          <TabsPanel value={tab}>
            <Typography
              as="p"
              variant="paragraph"
              color="muted"
              aria-live="polite"
              className="mt-6"
            >
              {text("Showing {{v0}} alumni", { v0: String(filtered.length) })}
            </Typography>
            {filtered.length === 0 ? (
              <EmptyState.Root align="center" className="mt-6">
                <EmptyState.Title>{text("No alumni match.")}</EmptyState.Title>
                <EmptyState.Description>
                  {text("Try another keyword or select all classes.")}
                </EmptyState.Description>
              </EmptyState.Root>
            ) : (
              <ul
                ref={listRef}
                className="mt-6 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3"
              >
                {filtered.map((alumnus) => (
                  <li
                    key={alumnus.id}
                    data-letter={letterOf(alumnus.name)}
                    tabIndex={-1}
                    // Off-screen cards are not laid out or painted until they come near the viewport.
                    className="min-w-0 scroll-mt-36 [content-visibility:auto] [contain-intrinsic-size:auto_150px]"
                  >
                    <AlumniDirectoryCard alumnus={alumnus} />
                  </li>
                ))}
              </ul>
            )}
          </TabsPanel>
        </Tabs>
      </div>
      {letters.length > 1 && (
        <AlphabetScrubber
          letters={letters}
          listRef={listRef}
          label={text("Alphabet navigation")}
          letterLabel={(letter) => text("Go to letter {{v0}}", { v0: letter })}
        />
      )}
    </main>
  );
}

function collectAlphabetTargets(
  listEl: HTMLUListElement | null,
  letters: string[],
  buttons: (HTMLButtonElement | null)[],
) {
  const cards = listEl?.querySelectorAll<HTMLElement>("[data-letter]");
  const targets = new Map<string, HTMLElement>();
  const ordered: { letter: string; el: HTMLElement }[] = [];
  if (cards) {
    for (const card of cards) {
      const letter = card.dataset.letter ?? "";
      ordered.push({ letter, el: card });
      if (letter && !targets.has(letter)) targets.set(letter, card);
    }
  }
  const offsets = letters.map((_, i) => {
    const btn = buttons[i];
    return btn ? btn.offsetTop + btn.offsetHeight / 2 : 0;
  });
  return { targets, ordered, offsets };
}

/** How far the rail follows a drag past its ends, easing toward 24px. */
function rubberBandOffset(clientY: number, rect: { top: number; bottom: number }): number {
  let overshoot = 0;
  if (clientY < rect.top) overshoot = clientY - rect.top;
  else if (clientY > rect.bottom) overshoot = clientY - rect.bottom;
  return (overshoot * 24) / (Math.abs(overshoot) + 48);
}

function paintScrubberTicks(
  ticks: (HTMLSpanElement | null)[],
  pill: HTMLSpanElement | null,
  letters: string[],
  offsets: number[],
  index: number,
  showPill: boolean,
) {
  for (let i = 0; i < letters.length; i++) {
    const tick = ticks[i];
    if (!tick) continue;
    const dist = index >= 0 ? Math.abs(i - index) : 99;
    tick.style.transform = `scaleX(${TICK_SCALES[dist] ?? 0.5})`;
    tick.style.opacity = TICK_OPACITIES[dist] ?? "0.4";
  }
  if (!pill) return;
  if (showPill && index >= 0 && letters[index]) {
    pill.textContent = letters[index];
    pill.style.opacity = "1";
    pill.style.transform = `translate3d(0, calc(${offsets[index] ?? 0}px - 50%), 0)`;
  } else {
    pill.style.opacity = "0";
  }
}

type ScrubberMode =
  | { kind: "idle" }
  | { kind: "hover"; index: number }
  | { kind: "drag"; rail: { top: number; bottom: number; step: number }; lastIndex: number };

function useAlphabetScrubber({
  letters,
  listRef,
  reducedMotion,
}: {
  letters: string[];
  listRef: RefObject<HTMLUListElement | null>;
  reducedMotion: boolean | null;
}) {
  const navRef = useRef<HTMLElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const scrubberElementsRef = useRef({
    buttons: [] as (HTMLButtonElement | null)[],
    ticks: [] as (HTMLSpanElement | null)[],
  });
  const scrubberLayoutCacheRef = useRef({
    offsets: [] as number[],
    targets: new Map<string, HTMLElement>(),
    ordered: [] as { letter: string; el: HTMLElement }[],
  });
  // Browsers synthesise compat mouse pointer events right after a touch lift;
  // `lastTouch` ignores them so the rail does not spring back open after a scrub.
  const scrubberGestureRef = useRef<{
    mode: ScrubberMode;
    scrollIndex: number;
    lastTouch: number;
  }>({
    mode: { kind: "idle" },
    scrollIndex: 0,
    lastTouch: 0,
  });
  const [isExpanded, setIsExpanded] = useState(false);
  const rubberY = useMotionValue(0);

  const recentTouch = () => Date.now() - scrubberGestureRef.current.lastTouch < 700;

  const setTickTransition = (enabled: boolean) => {
    for (const tick of scrubberElementsRef.current.ticks) {
      if (tick) tick.style.transitionDuration = enabled && !reducedMotion ? "150ms" : "0ms";
    }
  };

  const paintActive = useCallback(
    (index: number, showPill: boolean) =>
      paintScrubberTicks(
        scrubberElementsRef.current.ticks,
        pillRef.current,
        letters,
        scrubberLayoutCacheRef.current.offsets,
        index,
        showPill,
      ),
    [letters],
  );

  const cacheTargetsAndOffsets = useCallback(() => {
    scrubberLayoutCacheRef.current = collectAlphabetTargets(
      listRef.current,
      letters,
      scrubberElementsRef.current.buttons,
    );
  }, [letters, listRef]);

  useEffect(() => {
    cacheTargetsAndOffsets();
    const updateFromScroll = () => {
      const cards = scrubberLayoutCacheRef.current.ordered;
      if (!cards.length) return;
      let letter = cards[0].letter;
      for (const card of cards) {
        if (card.el.getBoundingClientRect().top > window.innerHeight / 3) break;
        letter = card.letter;
      }
      const nextIdx = letters.indexOf(letter);
      if (nextIdx < 0) return;
      scrubberGestureRef.current.scrollIndex = nextIdx;
      if (scrubberGestureRef.current.mode.kind === "idle") paintActive(nextIdx, false);
    };
    updateFromScroll();
    window.addEventListener("scroll", updateFromScroll, { passive: true });
    return () => window.removeEventListener("scroll", updateFromScroll);
  }, [cacheTargetsAndOffsets, letters, paintActive]);

  const jumpIndex = (index: number, moveFocus = false) => {
    const letter = letters[index];
    if (!letter) return;
    const target = scrubberLayoutCacheRef.current.targets.get(letter);
    target?.scrollIntoView({ block: "start", behavior: "auto" });
    if (moveFocus) target?.focus({ preventScroll: true });
    scrubberGestureRef.current.scrollIndex = index;
  };

  const dragTo = (clientY: number) => {
    const { mode } = scrubberGestureRef.current;
    if (mode.kind !== "drag" || !letters.length) return;
    rubberY.set(reducedMotion ? 0 : rubberBandOffset(clientY, mode.rail));
    const index = Math.min(
      letters.length - 1,
      Math.max(0, Math.floor((clientY - mode.rail.top) / mode.rail.step)),
    );
    if (index === mode.lastIndex) return;
    mode.lastIndex = index;
    paintActive(index, true);
    jumpIndex(index);
  };

  const collapse = () => {
    scrubberGestureRef.current.mode = { kind: "idle" };
    setIsExpanded(false);
    paintActive(scrubberGestureRef.current.scrollIndex, false);
  };

  const finishDrag = (shouldCollapse: boolean) => {
    const g = scrubberGestureRef.current;
    g.mode = { kind: "idle" };
    setTickTransition(true);
    if (reducedMotion) rubberY.set(0);
    else animate(rubberY, 0, { type: "spring", stiffness: 500, damping: 32 });
    if (shouldCollapse) collapse();
    else paintActive(g.scrollIndex, false);
  };

  const navHandlers = {
    onPointerEnter: (event: React.PointerEvent<HTMLElement>) => {
      if (event.pointerType === "mouse" && !recentTouch()) setIsExpanded(true);
    },
    onPointerLeave: () => {
      if (scrubberGestureRef.current.mode.kind !== "drag") collapse();
    },
    onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      const first = scrubberElementsRef.current.buttons[0]?.getBoundingClientRect();
      const last = scrubberElementsRef.current.buttons[letters.length - 1]?.getBoundingClientRect();
      if (!first || !last) return;
      cacheTargetsAndOffsets();
      scrubberGestureRef.current.mode = {
        kind: "drag",
        rail: {
          top: first.top,
          bottom: last.bottom,
          step: (last.bottom - first.top) / letters.length,
        },
        lastIndex: -1,
      };
      setTickTransition(false);
      setIsExpanded(true);
      navRef.current?.setPointerCapture(event.pointerId);
      dragTo(event.clientY);
    },
    onPointerMove: (event: React.PointerEvent<HTMLElement>) => {
      if (scrubberGestureRef.current.mode.kind === "drag") dragTo(event.clientY);
    },
    onPointerUp: (event: React.PointerEvent<HTMLElement>) => {
      if (scrubberGestureRef.current.mode.kind !== "drag") return;
      if (event.pointerType !== "mouse") scrubberGestureRef.current.lastTouch = Date.now();
      finishDrag(event.pointerType !== "mouse" || !navRef.current?.matches(":hover"));
    },
    onPointerCancel: () => {
      if (scrubberGestureRef.current.mode.kind === "drag") finishDrag(true);
    },
    onBlur: (event: React.FocusEvent<HTMLElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget)) collapse();
    },
  };

  const tick = {
    hover: (index: number, event: React.PointerEvent<HTMLElement>) => {
      if (
        event.pointerType !== "mouse" ||
        recentTouch() ||
        scrubberGestureRef.current.mode.kind === "drag"
      ) {
        return;
      }
      scrubberGestureRef.current.mode = { kind: "hover", index };
      paintActive(index, true);
    },
    focus: (index: number) => {
      setIsExpanded(true);
      scrubberGestureRef.current.mode = { kind: "hover", index };
      paintActive(index, true);
    },
    blur: () => {
      scrubberGestureRef.current.mode = { kind: "idle" };
      paintActive(scrubberGestureRef.current.scrollIndex, false);
    },
    jump: jumpIndex,
  };

  const setButtonRef = (index: number, el: HTMLButtonElement | null) => {
    scrubberElementsRef.current.buttons[index] = el;
  };
  const setTickRef = (index: number, el: HTMLSpanElement | null) => {
    scrubberElementsRef.current.ticks[index] = el;
  };

  return { navRef, pillRef, setButtonRef, setTickRef, isExpanded, rubberY, navHandlers, tick };
}

function AlphabetScrubber({
  letters,
  listRef,
  label,
  letterLabel,
}: {
  letters: string[];
  listRef: RefObject<HTMLUListElement | null>;
  label: string;
  letterLabel: (letter: string) => string;
}) {
  const reducedMotion = useReducedMotion();
  const { navRef, pillRef, setButtonRef, setTickRef, isExpanded, rubberY, navHandlers, tick } =
    useAlphabetScrubber({
      letters,
      listRef,
      reducedMotion,
    });

  return (
    <div className="fixed left-0 top-1/2 z-20 -translate-y-1/2">
      <m.div style={reducedMotion ? undefined : { y: rubberY }}>
        <nav
          ref={navRef}
          aria-label={label}
          className={`relative flex touch-none flex-col items-start py-2 transition-transform duration-200 before:absolute before:-inset-y-2 before:left-0 before:w-12 before:content-[''] ${
            isExpanded ? "translate-x-0" : "-translate-x-1"
          }`}
          {...navHandlers}
        >
          <span
            ref={pillRef}
            aria-hidden="true"
            style={{ opacity: 0 }}
            className="pointer-events-none absolute left-12 top-0 rounded-md bg-bg-strong-950 px-2 py-1 text-label-sm text-text-white-0 transition-opacity duration-100"
          />
          {letters.map((letter, index) => (
            <ButtonPrimitive
              key={letter}
              ref={(el) => setButtonRef(index, el)}
              aria-label={letterLabel(letter)}
              onPointerEnter={(event) => tick.hover(index, event)}
              onFocus={() => tick.focus(index)}
              onBlur={tick.blur}
              // A keyboard click (detail 0) also moves focus, so Tab continues from the chosen letter
              // instead of from the rail at the end of the page.
              onClick={(event) => tick.jump(index, event.detail === 0)}
              className="group relative flex h-3 w-11 items-center justify-start pl-1 focus-visible:outline-2 focus-visible:outline-primary-base"
            >
              <span
                ref={(el) => setTickRef(index, el)}
                className="h-0.5 w-6 origin-left rounded-full bg-text-sub-600 transition-[transform,opacity] duration-150"
              />
            </ButtonPrimitive>
          ))}
        </nav>
      </m.div>
    </div>
  );
}
