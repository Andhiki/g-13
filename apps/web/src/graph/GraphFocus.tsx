import { useCallback, useEffect, useEffectEvent, useRef } from "react";
import type { RefObject } from "react";
import { useOnViewportChange, useReactFlow } from "@xyflow/react";
import { courseLayout } from "../courses/layout";
import { prefersReducedMotion } from "../ui/media-query";
import { LANE_STEP, LANE_WIDTH, LANE_X } from "./model";

export function GraphFocus({
  active = true,
  selectedId,
  navigation,
  resetKey,
  stage,
  overview,
}: {
  active?: boolean;
  selectedId: string | null;
  navigation: { semester: number } | null;
  resetKey: string;
  stage: RefObject<HTMLElement | null>;
  overview: {
    titleSelector: string;
    anchor: (
      title: HTMLElement,
      getNode: ReturnType<typeof useReactFlow>["getNode"],
    ) => { x: number; y: number } | null;
    duration?: number;
  };
}) {
  const { viewportInitialized, setCenter, setViewport, getNode } = useReactFlow();
  const previous = useRef({ navigation, resetKey, initialized: false });
  const apply = useEffectEvent(() => {
    if (selectedId !== null) return;
    if (navigation) {
      const reducedMotion = !active || prefersReducedMotion();
      void setCenter(LANE_X + (navigation.semester - 1) * LANE_STEP + LANE_WIDTH / 2, 420, {
        zoom: 0.72,
        duration: reducedMotion ? 0 : 600,
      });
      return;
    }
    const root = stage.current;
    const title = root?.querySelector<HTMLElement>(overview.titleSelector);
    if (!root || !title) return;
    const anchor = overview.anchor(title, getNode);
    if (!anchor) return;
    const bounds = root.getBoundingClientRect();
    const phone = window.matchMedia(courseLayout.phoneQuery).matches;
    const left = Math.max(24, bounds.width * 0.075);
    const zoom = Math.min(phone ? 0.8 : 1.2, (bounds.width - left - 24) / title.offsetWidth);
    const viewport = { x: left - anchor.x * zoom, y: bounds.height / 3 - anchor.y * zoom, zoom };
    if (overview.duration !== undefined) {
      void setViewport(viewport, { duration: prefersReducedMotion() ? 0 : overview.duration });
    } else {
      void setViewport(viewport);
    }
  });

  useEffect(() => {
    if (!viewportInitialized) return;
    const changed =
      !previous.current.initialized ||
      previous.current.navigation !== navigation ||
      previous.current.resetKey !== resetKey;
    if (selectedId !== null) {
      if (!previous.current.initialized) {
        previous.current = { navigation, resetKey, initialized: true };
      }
      return;
    }
    previous.current = { navigation, resetKey, initialized: true };
    if (!changed) return;
    const timer = window.setTimeout(apply, 30);
    return () => window.clearTimeout(timer);
  }, [selectedId, navigation, resetKey, viewportInitialized]);

  return null;
}

export function useVisibleSemesters(
  enabled: boolean,
  measure: () => number[],
  onVisibleSemesters: (semesters: number[]) => void,
) {
  const lastVisible = useRef<string | null>(null);
  const update = useCallback(() => {
    const next = measure();
    const key = next.join(",");
    if (lastVisible.current !== key) {
      lastVisible.current = key;
      onVisibleSemesters(next);
    }
  }, [measure, onVisibleSemesters]);

  useOnViewportChange({ onChange: enabled ? update : undefined });

  useEffect(() => {
    if (!enabled) return;
    lastVisible.current = null;
    // Reports which semester lanes are visible in the viewport after render.
    // react-doctor-disable-next-line react-doctor/no-pass-data-to-parent
    update();
  }, [enabled, update]);
}
