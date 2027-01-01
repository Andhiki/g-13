import { useEffect } from "react";
import type { Dispatch, RefObject, SetStateAction } from "react";

declare global {
  interface Window {
    earlyClick?: Element | null;
  }
}

/** Runs in the document head and remembers the last button clicked, until React takes over. */
export const earlyClickScript = `addEventListener("click",function(e){window.earlyClick=e.target instanceof Element?e.target.closest("button"):null},true);`;

/**
 * Repeats a click that landed on this button before the page was interactive. React drops those
 * clicks, so the button looks ready but does nothing.
 *
 * The click may also reach React normally, so use this only where a second click changes nothing,
 * such as a button that opens a dialog. A menu button closes on a second click, so pass its
 * `setOpen` to open the menu instead of clicking again.
 */
export function useEarlyClick(
  button: RefObject<HTMLButtonElement | null>,
  setOpen?: Dispatch<SetStateAction<boolean>>,
) {
  useEffect(() => {
    if (!button.current || window.earlyClick !== button.current) return;
    window.earlyClick = null;
    if (setOpen) setOpen(true);
    else button.current.click();
  }, [button, setOpen]);
}
