import { expect, test } from "bun:test";
import { revealViewport } from "./reveal-viewport";

const area = { left: 16, top: 96, right: 1000, bottom: 700 };
const viewport = { x: 10, y: 20, zoom: 0.7 };

test("a course that is already on screen does not move the map", () => {
  const box = { left: 100, top: 100, right: 300, bottom: 180 };
  expect(revealViewport(viewport, box, area)).toBeNull();
});

test("an off-screen course pans the map just far enough and keeps the zoom", () => {
  const below = { left: 100, top: 800, right: 300, bottom: 880 };
  expect(revealViewport(viewport, below, area)).toEqual({ x: 10, y: -160, zoom: 0.7 });
  const aboveLeft = { left: -250, top: 40, right: -50, bottom: 120 };
  expect(revealViewport(viewport, aboveLeft, area)).toEqual({ x: 276, y: 76, zoom: 0.7 });
});

test("a box larger than the screen shows its start", () => {
  const wide = { left: 200, top: 200, right: 1400, bottom: 260 };
  expect(revealViewport(viewport, wide, area)).toEqual({ x: -174, y: 20, zoom: 0.7 });
});
