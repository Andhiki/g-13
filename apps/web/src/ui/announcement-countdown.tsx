import { useEffect, useState } from "react";
import { resolveAnnouncementCountdown } from "./announcement-countdown-reading";
import type { AnnouncementCountdownUnit } from "./announcement-countdown-reading";

export function useAnnouncementClock(latestTarget: number | null): number | null {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    if (latestTarget === null) return;
    const current = Date.now();
    // oxlint-disable-next-line react/set-state-in-effect -- the clock starts after hydration so server and client markup match
    setNow(current);
    if (latestTarget <= current) return;

    const timer = window.setInterval(() => {
      const tick = Date.now();
      setNow(tick);
      if (latestTarget <= tick) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [latestTarget]);

  return now;
}

export function AnnouncementCountdown({
  countdownAt,
  now,
  text,
}: {
  countdownAt: number;
  now: number | null;
  text: (key: string) => string;
}) {
  if (now === null) return null;
  const reading = resolveAnnouncementCountdown(countdownAt, now);
  if (reading.state === "happening-now") {
    return (
      <span className="ml-2 inline-block origin-left whitespace-nowrap font-semibold motion-safe:animate-in motion-safe:zoom-in-95 motion-safe:duration-250">
        {text("Happening now")}
      </span>
    );
  }

  const prefix = text("Starts in");
  const summary =
    reading.summary === "less-than-minute"
      ? `${prefix} ${text("less than a minute")}`
      : `${prefix} ${reading.summary.value} ${text(longUnit(reading.summary.unit, reading.summary.value))}`;
  const compactParts = reading.parts.map(({ unit, value }) => `${value}${text(shortUnit(unit))}`);

  return (
    <span className="ml-2 inline-flex origin-left items-baseline gap-1.5 whitespace-nowrap">
      <span aria-hidden="true" className="text-static-white/75">
        {prefix}
      </span>
      <span aria-hidden="true" className="font-semibold tabular-nums">
        {compactParts.join(" ")}
      </span>
      <span className="sr-only">{summary}</span>
    </span>
  );
}

function longUnit(unit: AnnouncementCountdownUnit, value: number): string {
  const singular = value === 1;
  switch (unit) {
    case "day":
      return singular ? "day" : "days";
    case "hour":
      return singular ? "hour" : "hours";
    case "minute":
      return singular ? "minute" : "minutes";
    case "second":
      return singular ? "second" : "seconds";
  }
}

function shortUnit(unit: AnnouncementCountdownUnit): string {
  switch (unit) {
    case "day":
      return "d";
    case "hour":
      return "h";
    case "minute":
      return "m";
    case "second":
      return "s";
  }
}
