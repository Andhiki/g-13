import { useEffect, useRef, useState } from "react";

type SharedLink = {
  selection: string;
  url: string;
  status: "copied" | "manual";
};

export function useSharedLink({
  selection,
  content,
  copiedDuration,
}: {
  selection: string;
  /** Copied instead of the page's address. */
  content?: string;
  copiedDuration?: number;
}) {
  const [result, setResult] = useState<SharedLink | null>(null);
  const attempt = useRef<{ selection: string; url: string } | null>(null);

  // Drops an earlier selection's result so it cannot reappear if that selection returns. Only on
  // change: a click can come before the first effects run, and its result must stay.
  useEffect(
    () => () => {
      attempt.current = null;
      setResult(null);
    },
    [selection],
  );

  useEffect(() => {
    if (result?.status !== "copied" || copiedDuration === undefined) return;
    const timer = window.setTimeout(() => setResult(null), copiedDuration);
    return () => window.clearTimeout(timer);
  }, [result, copiedDuration]);

  async function copyLink() {
    const snapshot = { selection, url: window.location.href };
    attempt.current = snapshot;
    let status: SharedLink["status"] = "copied";
    try {
      await navigator.clipboard.writeText(content ?? snapshot.url);
    } catch {
      status = "manual";
    }
    if (attempt.current !== snapshot || window.location.href !== snapshot.url) return false;
    setResult({ ...snapshot, status });
    return status === "copied";
  }

  function dismiss() {
    attempt.current = null;
    setResult(null);
  }

  return { share: result?.selection === selection ? result : null, copyLink, dismiss };
}
