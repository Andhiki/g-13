import { useSyncExternalStore } from "react";

const browserIdKey = "lecturer-review-browser-id";
let browserId: string | false | undefined;

// The ID is created once and never changes, so there is nothing to subscribe to.
const subscribe = () => () => {};

function readBrowserId(): string | false {
  if (browserId !== undefined) return browserId;
  try {
    browserId = localStorage.getItem(browserIdKey) || crypto.randomUUID();
    localStorage.setItem(browserIdKey, browserId);
  } catch {
    browserId = false;
  }
  return browserId;
}

/**
 * The anonymous ID this browser likes reviews with: `null` until the page hydrates, and
 * `false` when browser storage is unavailable.
 */
export function useBrowserId(): string | false | null {
  return useSyncExternalStore(subscribe, readBrowserId, () => null);
}
