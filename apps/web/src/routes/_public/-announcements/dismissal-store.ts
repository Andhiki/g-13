import { DISMISSED_ANNOUNCEMENTS_KEY } from "./dismissals";

// Dismissals live in localStorage; this keeps the last write in memory too, so a dismissal
// still hides its row when storage is unavailable or full.
const listeners = new Set<() => void>();
let unsaved: string | null = null;

export function readDismissals(): string | null {
  if (unsaved !== null) return unsaved;
  try {
    return window.localStorage.getItem(DISMISSED_ANNOUNCEMENTS_KEY);
  } catch {
    return null;
  }
}

export function readServerDismissals(): string | null {
  return null;
}

export function subscribeDismissals(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== DISMISSED_ANNOUNCEMENTS_KEY) return;
    unsaved = null;
    listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function writeDismissals(raw: string) {
  unsaved = raw;
  try {
    window.localStorage.setItem(DISMISSED_ANNOUNCEMENTS_KEY, raw);
    unsaved = null;
  } catch {
    // Storage is unavailable or full; `unsaved` keeps the value for this tab.
  }
  for (const listener of listeners) listener();
}
