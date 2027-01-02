import { useEffect, useState } from "react";
import { Button } from "@/ui/button";
import { Typography } from "@/ui/typography";
import { useLocale } from "@/useLocale";
import { puzzleDay, puzzleEnd } from "../-shared/puzzle";

function clock(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

/**
 * Counts down to the next puzzle once this one is finished. At midnight it offers the new puzzle
 * instead of swapping it in, so nobody loses a game they are in the middle of.
 */
export function NextPuzzle({
  day,
  finished,
  playToday,
}: {
  day: number;
  finished: boolean;
  playToday: () => void;
}) {
  const { text } = useLocale("tebak");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const today = puzzleDay(now);

  if (today !== day) {
    return (
      <Button.Root variant="neutral" mode="stroke" className="mt-4" onClick={playToday}>
        {text("Play puzzle #{{day}}", { day: today })}
      </Button.Root>
    );
  }
  if (!finished) return null;
  return (
    <Typography as="p" variant="caption" color="muted" className="mb-0 mt-4 tabular-nums">
      {text("Next course in {{time}}", { time: clock(puzzleEnd(day) - now) })}
    </Typography>
  );
}
