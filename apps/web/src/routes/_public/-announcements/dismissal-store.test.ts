import { afterEach, beforeEach, expect, test } from "bun:test";
import { installBrowserStorage } from "@/test/browser-storage";
import { readDismissals, subscribeDismissals, writeDismissals } from "./dismissal-store";
import { DISMISSED_ANNOUNCEMENTS_KEY } from "./dismissals";

let browser: ReturnType<typeof installBrowserStorage>;
beforeEach(() => {
  browser = installBrowserStorage();
});
afterEach(() => browser.uninstall());

test("a dismissal is saved and announced to the page", () => {
  let changes = 0;
  const unsubscribe = subscribeDismissals(() => changes++);
  expect(readDismissals()).toBeNull();
  writeDismissals('{"a":1}');
  expect(browser.values.get(DISMISSED_ANNOUNCEMENTS_KEY)).toBe('{"a":1}');
  expect(readDismissals()).toBe('{"a":1}');
  expect(changes).toBe(1);

  unsubscribe();
  writeDismissals('{"a":1,"b":2}');
  expect(changes).toBe(1);
});

test("a dismissal in another tab hides the row here, and other keys are ignored", () => {
  let changes = 0;
  const unsubscribe = subscribeDismissals(() => changes++);
  browser.changeInOtherTab("curriculum-theme", "dark");
  expect(changes).toBe(0);
  browser.changeInOtherTab(DISMISSED_ANNOUNCEMENTS_KEY, '{"b":2}');
  expect(changes).toBe(1);
  expect(readDismissals()).toBe('{"b":2}');
  unsubscribe();
});

test("a dismissal still hides its row for the visit when storage is blocked", () => {
  let changes = 0;
  const unsubscribe = subscribeDismissals(() => changes++);
  browser.blocked = true;
  expect(readDismissals()).toBeNull();
  writeDismissals('{"a":1}');
  expect(changes).toBe(1);
  expect(readDismissals()).toBe('{"a":1}');

  // Once storage works again, what another tab saves replaces the copy kept for the visit.
  browser.blocked = false;
  browser.changeInOtherTab(DISMISSED_ANNOUNCEMENTS_KEY, '{"b":2}');
  expect(readDismissals()).toBe('{"b":2}');
  unsubscribe();
});
