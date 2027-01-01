import type { AnyRouter } from "@tanstack/react-router";
import { useEffect } from "react";

// Whether the visitor has gone anywhere since the document loaded. A first load keeps its own focus.
let navigated = false;

// The home page stays mounted but inert behind other pages, with a <main> of its own.
const pageMain = () => document.querySelector<HTMLElement>("main:not([inert] *)");

function focusQuietly(element: HTMLElement | null, options?: FocusOptions) {
  if (!element) return;
  element.tabIndex = -1;
  element.style.outline = "none";
  element.focus(options);
}

export function focusMainContent() {
  focusQuietly(pageMain());
}

function focusPage() {
  const main = pageMain();
  // Coming back to an open course: Escape closes it only from inside. A closing one is inert.
  const drawer = main?.querySelector<HTMLElement>("[role=dialog]:not([inert], [inert] *)");
  // A map's own title goes away while a course is open, and focusing it would pan the map.
  const heading = main?.querySelector<HTMLElement>("h1:not([inert] *, .react-flow *)");
  // The router has already put the page at its top or its restored scroll.
  focusQuietly(drawer ?? heading ?? main, { preventScroll: true });
}

/**
 * Moves focus to the new page's heading when the path changes, so screen readers hear where they
 * are. Leaves focus alone when the new page or a dialog on it took it.
 */
export function focusPagesOnNavigation(router: AnyRouter) {
  let leaving: Element | null = null;
  router.subscribe("onBeforeLoad", ({ fromLocation, hrefChanged }) => {
    if (fromLocation && hrefChanged) navigated = true;
    leaving = document.activeElement;
  });
  router.subscribe("onRendered", ({ fromLocation, toLocation }) => {
    if (!fromLocation || fromLocation.pathname === toLocation.pathname) return;
    const focused = document.activeElement;
    // Closing a menu in the dashboard's sidebar, which stays, hands focus back to its button.
    const taken =
      focused !== leaving &&
      !focused?.closest("aside") &&
      focused?.closest("main, [role=dialog]")?.closest("[inert]") === null;
    if (!taken) focusPage();
  });
}

/** Focuses the page once lazy content next to it is on screen, if loading it dropped the focus. */
export function FocusLoadedPage() {
  useEffect(() => {
    if (navigated && document.activeElement === document.body) focusPage();
  }, []);
  return null;
}
