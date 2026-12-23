import type { Viewport } from "@xyflow/react";

type Box = { left: number; top: number; right: number; bottom: number };

/** How far to move along one axis so `start`..`end` fits; a box too long to fit shows its start. */
function shiftIntoRange(start: number, end: number, min: number, max: number) {
  if (start < min || end - start > max - min) return min - start;
  return end > max ? max - end : 0;
}

/** The smallest pan that brings `box` inside `area`, or null when it already fits. */
export function revealViewport(viewport: Viewport, box: Box, area: Box): Viewport | null {
  const x = shiftIntoRange(box.left, box.right, area.left, area.right);
  const y = shiftIntoRange(box.top, box.bottom, area.top, area.bottom);
  if (x === 0 && y === 0) return null;
  return { x: viewport.x + x, y: viewport.y + y, zoom: viewport.zoom };
}
