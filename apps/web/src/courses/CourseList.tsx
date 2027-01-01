import { useLocale } from "@/useLocale";
import { prefersReducedMotion } from "@/ui/media-query";
import { Typography } from "@/ui/typography";
import { useDeferredValue, useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { useHydrated } from "@tanstack/react-router";
import { CourseTable } from "./CourseTable";
import type { CourseSection } from "./CourseTable";

function rowCount(section: CourseSection) {
  return section.courses.length + (section.activities?.length ?? 0);
}

/** The leading sections that fill the window, going by the shortest row and page header. */
function firstScreen(sections: readonly CourseSection[]) {
  const rowHeight = window.matchMedia("(width < 640px)").matches ? 69 : 40;
  let height = 260;
  const last = sections.findIndex(
    (section) => (height += rowCount(section) * rowHeight) >= window.innerHeight,
  );
  return last === -1 ? sections : sections.slice(0, last + 1);
}

/** The list view's page body; it makes room for the course drawer while a course is open. */
export function CourseList({
  header,
  sections,
  navigation,
  onVisibleSemesters,
  selectedId,
  select,
}: {
  header: ReactNode;
  sections: readonly CourseSection[];
  navigation: { semester: number } | null;
  onVisibleSemesters: (semesters: number[]) => void;
  selectedId: string | null;
  select: (id: string) => void;
}) {
  const { text } = useLocale();
  // Building every row at once freezes a slow phone for seconds, so opening the list paints one
  // screen of rows first and builds the rest without blocking taps.
  const complete = useDeferredValue(true, !useHydrated());
  const shown = complete ? sections : firstScreen(sections);
  // At 120px a row the page is tall enough for a restored scroll position until the rest is there.
  const reservedHeight =
    shown === sections
      ? undefined
      : sections.reduce((rows, section) => rows + rowCount(section), 0) * 120;
  const droppedNavigation = useRef<typeof navigation>(null);

  useEffect(() => {
    const elements = [...document.querySelectorAll<HTMLElement>("[data-semester]")];
    if (elements.length === 0) onVisibleSemesters([]);
    let observer: IntersectionObserver;
    const observe = () => {
      observer?.disconnect();
      const visible = new Set<HTMLElement>();
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!(entry.target instanceof HTMLElement)) continue;
            if (entry.isIntersecting) visible.add(entry.target);
            else visible.delete(entry.target);
          }
          onVisibleSemesters(
            elements.flatMap((element) =>
              visible.has(element) ? [Number(element.dataset.semester)] : [],
            ),
          );
        },
        { rootMargin: `-${window.innerHeight * 0.25}px 0px -${window.innerHeight * 0.25}px 0px` },
      );
      for (const element of elements) observer.observe(element);
    };
    observe();
    window.addEventListener("resize", observe);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", observe);
    };
  }, [shown, onVisibleSemesters]);

  // The jump to a semester waits for every row. Scrolling, touching or typing first drops it.
  useEffect(() => {
    if (complete) return;
    const drop = () => {
      droppedNavigation.current = navigation;
    };
    window.addEventListener("wheel", drop, { passive: true });
    window.addEventListener("touchstart", drop, { passive: true });
    window.addEventListener("keydown", drop, { capture: true });
    return () => {
      window.removeEventListener("wheel", drop);
      window.removeEventListener("touchstart", drop);
      window.removeEventListener("keydown", drop, { capture: true });
    };
  }, [navigation, complete]);

  useEffect(() => {
    if (!navigation || !complete || droppedNavigation.current === navigation) return;
    const section = document.getElementById(`semester-${navigation.semester}`);
    if (!section) return;
    const headerHeight = document.querySelector("header")?.getBoundingClientRect().height ?? 0;
    const top = headerHeight + (window.matchMedia("(width < 1100px)").matches ? 144 : 128);
    const target = Math.max(
      0,
      Math.min(
        window.scrollY + section.getBoundingClientRect().top - top,
        document.documentElement.scrollHeight - window.innerHeight,
      ),
    );
    window.scrollTo({
      top: target,
      left: 0,
      behavior: prefersReducedMotion() ? "instant" : "smooth",
    });
    const stop = () => window.scrollTo({ top: window.scrollY, behavior: "instant" });
    window.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("touchstart", stop, { passive: true });
    // Capture, so the shortcut's own keydown, still bubbling here, doesn't stop its scroll.
    window.addEventListener("keydown", stop, { capture: true });
    return () => {
      stop();
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchstart", stop);
      window.removeEventListener("keydown", stop, { capture: true });
    };
  }, [navigation, complete]);

  return (
    <section
      className={`bg-bg-white-0 px-4 pb-[76px] pt-32 text-text-strong-950 [&_button]:scroll-mt-[calc(var(--app-header-height)+7rem)] transition-[padding] duration-200 ease-out motion-reduce:transition-none max-[1100px]:pt-36 max-[640px]:pt-28 ${selectedId === null ? "" : "min-[650px]:pl-[calc(var(--course-details-width)+16px)] max-[650px]:pb-[calc(var(--course-sheet-height)+76px)]"}`}
    >
      <div className="mx-auto max-w-3xl">
        {header}
        {sections.length ? (
          <div
            className="space-y-10 [&>section+section]:border-t [&>section+section]:border-stroke-soft-200 [&>section+section]:pt-6"
            style={{ minHeight: reservedHeight }}
            aria-label={text("Course list")}
          >
            {shown.map((section) => (
              <CourseTable
                key={section.id}
                section={section}
                selectedId={selectedId}
                select={select}
              />
            ))}
          </div>
        ) : (
          <div className="p-4">
            <Typography as="p" variant="paragraph" color="muted" role="status">
              {text("No courses match these filters.")}
            </Typography>
          </div>
        )}
      </div>
    </section>
  );
}
