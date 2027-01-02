import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";
import { useOnViewportChange, useReactFlow } from "@xyflow/react";
import { courseLayout } from "../courses/layout";
import { prefersReducedMotion } from "../ui/media-query";
import { LANE_STEP, LANE_WIDTH, LANE_X } from "./model";

const OVERVIEW_READY_FALLBACK_MS = 300;

export function GraphFocus({
  active = true,
  selectedId,
  navigation,
  resetKey,
  stageRef,
  overview,
  onOverviewReady,
}: {
  active?: boolean;
  selectedId: string | null;
  navigation: { semester: number } | null;
  resetKey: string;
  stageRef: RefObject<HTMLElement | null>;
  overview: {
    titleSelector: string;
    anchor: (
      title: HTMLElement,
      getNode: ReturnType<typeof useReactFlow>["getNode"],
    ) => { x: number; y: number } | null;
    duration?: number;
  };
  /** Called with `false` while the initial instant overview positions, and `true` once ready. */
  onOverviewReady?: (ready: boolean) => void;
}) {
  const { viewportInitialized, setCenter, setViewport, getNode } = useReactFlow();
  const previousFocusStateRef = useRef({ navigation, resetKey, initialized: false });
  const computeOverview = useEffectEvent(() => {
    const root = stageRef.current;
    const title = root?.querySelector<HTMLElement>(overview.titleSelector);
    if (!root || !title || title.offsetWidth === 0) return null;
    const anchor = overview.anchor(title, getNode);
    if (!anchor) return null;
    const bounds = root.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) return null;
    const phone = window.matchMedia(courseLayout.phoneQuery).matches;
    const left = Math.max(24, bounds.width * 0.075);
    const zoom = Math.min(phone ? 0.8 : 1.2, (bounds.width - left - 24) / title.offsetWidth);
    return { x: left - anchor.x * zoom, y: bounds.height / 3 - anchor.y * zoom, zoom };
  });
  const applyNavigation = useEffectEvent(() => {
    if (selectedId !== null || !navigation) return;
    const reducedMotion = !active || prefersReducedMotion();
    void setCenter(LANE_X + (navigation.semester - 1) * LANE_STEP + LANE_WIDTH / 2, 420, {
      zoom: 0.72,
      duration: reducedMotion ? 0 : 600,
    });
  });
  const applyOverview = useEffectEvent(async () => {
    if (selectedId !== null) return true;
    const viewport = computeOverview();
    if (!viewport) return false;
    return setViewport(viewport, { duration: prefersReducedMotion() ? 0 : overview.duration });
  });

  useLayoutEffect(() => {
    if (!viewportInitialized) return;
    const wasInitialized = previousFocusStateRef.current.initialized;
    const changed =
      !wasInitialized ||
      previousFocusStateRef.current.navigation !== navigation ||
      previousFocusStateRef.current.resetKey !== resetKey;
    if (selectedId !== null) {
      if (!wasInitialized) {
        previousFocusStateRef.current = { navigation, resetKey, initialized: true };
        onOverviewReady?.(true);
      }
      return;
    }
    previousFocusStateRef.current = { navigation, resetKey, initialized: true };
    if (!changed) return;

    let cancelled = false;
    let raf = 0;
    let timer = 0;

    if (navigation) {
      onOverviewReady?.(true);
      timer = window.setTimeout(applyNavigation, 30);
    } else if (overview.duration !== undefined) {
      // Animated overviews (e.g. roadmap) keep their settled initial delay.
      timer = window.setTimeout(() => void applyOverview(), 30);
    } else {
      // Instant overviews (e.g. home curriculum map) apply before revealing the viewport so
      // defaultViewport never flashes between the fallback title and the overview position.
      const shouldHide = !wasInitialized;
      if (shouldHide) onOverviewReady?.(false);
      const reveal = () => {
        if (!cancelled) onOverviewReady?.(true);
      };
      if (shouldHide) timer = window.setTimeout(reveal, OVERVIEW_READY_FALLBACK_MS);

      const tryApply = () => {
        void applyOverview().then((applied) => {
          if (cancelled) return;
          if (!applied) {
            raf = window.requestAnimationFrame(tryApply);
            return;
          }
          window.clearTimeout(timer);
          if (shouldHide) raf = window.requestAnimationFrame(reveal);
        });
      };
      tryApply();
    }

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [selectedId, navigation, resetKey, viewportInitialized, overview.duration, onOverviewReady]);

  return null;
}

export function useVisibleSemesters(
  enabled: boolean,
  measure: () => number[],
  onVisibleSemesters: (semesters: number[]) => void,
) {
  const lastVisibleKeyRef = useRef<string | null>(null);
  const update = useCallback(() => {
    const next = measure();
    const key = next.join(",");
    if (lastVisibleKeyRef.current !== key) {
      lastVisibleKeyRef.current = key;
      onVisibleSemesters(next);
    }
  }, [measure, onVisibleSemesters]);

  useOnViewportChange({ onChange: enabled ? update : undefined });

  useEffect(() => {
    if (!enabled) return;
    lastVisibleKeyRef.current = null;
    // Reports which semester lanes are visible in the viewport after render.
    // react-doctor-disable-next-line react-doctor/no-pass-data-to-parent
    update();
  }, [enabled, update]);
}
