import { createContext, useContext, useEffect } from "react";
import { shortcuts, useShortcutHint } from "@ui-sdk/react/shortcuts";
import type { ShortcutHandler } from "@ui-sdk/react/shortcuts";

/**
 * One shortcut registration. A bare function registers plain keys; the object
 * form adds what the registry needs to guard or list the shortcut: keys with
 * `allowInInput` fire while someone types, `repeat` fires on key hold, `when`
 * gates each press, and `description` feeds the keyboard-help panel.
 */
export type ShortcutAction =
  | ShortcutHandler
  | {
      run: ShortcutHandler;
      description?: string;
      allowInInput?: boolean;
      repeat?: boolean;
      when?: () => boolean;
    };

const ShortcutsActive = createContext(true);

/**
 * Turns off `useKeyboardShortcuts` for a subtree that stays mounted while hidden, such as
 * the home page kept alive behind other pages.
 */
export const ShortcutScope = ShortcutsActive.Provider;

/**
 * Registers keyboard shortcuts while the component is mounted, in the shared
 * ui-sdk registry (one per page; ui-sdk popups register into the same one).
 * Keys are `+`-joined: "1", "/", "escape", "mod+k", "shift+g". Plain keys stay
 * quiet while someone types in a field, and page shortcuts pause while a modal
 * is open. Keys may appear and disappear between renders; handlers are always
 * the latest passed in.
 */
export function useKeyboardShortcuts(shortcutsByName: Record<string, ShortcutAction>) {
  const active = useContext(ShortcutsActive);
  // oxlint-disable-next-line @nkzw/require-use-effect-arguments -- re-registers every render so handlers stay current
  useEffect(() => {
    if (!active) return;
    const unregisters = Object.entries(shortcutsByName).map(([keys, action]) => {
      if (typeof action === "function") return shortcuts.register(keys, action);
      const { run, ...options } = action;
      return shortcuts.register(keys, run, options);
    });
    return () => unregisters.forEach((unregister) => unregister());
  });
}

export { shortcuts, useShortcutHint };
