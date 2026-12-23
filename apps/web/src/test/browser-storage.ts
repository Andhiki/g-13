/**
 * Installs a stand-in for the browser's `window` and `localStorage`, for modules that keep state
 * there. `blocked` makes every access throw, as private browsing and full storage do.
 */
export function installBrowserStorage() {
  const values = new Map<string, string>();
  const access = <T>(operation: () => T): T => {
    if (browser.blocked) throw new DOMException("Storage is unavailable", "SecurityError");
    return operation();
  };
  const localStorage = {
    getItem: (key: string) => access(() => values.get(key) ?? null),
    setItem: (key: string, value: string) => access(() => void values.set(key, value)),
    removeItem: (key: string) => access(() => void values.delete(key)),
  };
  const window = Object.assign(new EventTarget(), { localStorage });
  const browser = {
    blocked: false,
    values,
    /** Another tab of the site changes a stored value. */
    changeInOtherTab(key: string, value: string) {
      values.set(key, value);
      window.dispatchEvent(Object.assign(new Event("storage"), { key }));
    },
    uninstall() {
      Reflect.deleteProperty(globalThis, "window");
      Reflect.deleteProperty(globalThis, "localStorage");
    },
  };
  Object.assign(globalThis, { window, localStorage });
  return browser;
}
