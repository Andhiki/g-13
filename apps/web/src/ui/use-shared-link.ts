import { useEffect, useRef, useState } from "react";

type ShareState =
  | { kind: "idle" }
  | { kind: "copied"; selection: string; url: string }
  | { kind: "manual"; selection: string; url: string };

export function useSharedLink({
  selection,
  copiedDuration,
}: {
  selection: string;
  copiedDuration?: number;
}) {
  const [state, setState] = useState<ShareState>({ kind: "idle" });
  const attempt = useRef<{ selection: string; url: string } | null>(null);

  // Drops an earlier selection's result so it cannot reappear if that selection returns. Only on
  // change: a click can come before the first effects run, and its result must stay.
  useEffect(
    () => () => {
      attempt.current = null;
      setState({ kind: "idle" });
    },
    [selection],
  );

  useEffect(() => {
    if (state.kind !== "copied" || copiedDuration === undefined) return;
    const timer = window.setTimeout(() => setState({ kind: "idle" }), copiedDuration);
    return () => window.clearTimeout(timer);
  }, [state, copiedDuration]);

  async function copyLink() {
    const snapshot = { selection, url: window.location.href };
    attempt.current = snapshot;
    let kind: "copied" | "manual" = "copied";
    try {
      await navigator.clipboard.writeText(snapshot.url);
    } catch {
      kind = "manual";
    }
    if (attempt.current !== snapshot || window.location.href !== snapshot.url) return false;
    setState({ kind, ...snapshot });
    return kind === "copied";
  }

  function dismiss() {
    attempt.current = null;
    setState({ kind: "idle" });
  }

  const share =
    state.kind !== "idle" && state.selection === selection
      ? { selection: state.selection, url: state.url, status: state.kind }
      : null;

  return { share, copyLink, dismiss };
}
