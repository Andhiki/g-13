import { useEffect, useState } from "react";
import { resolveAnnouncementCountdown } from "./announcement-countdown-reading";
import type { AnnouncementCountdownUnit } from "./announcement-countdown-reading";

const UNIT_LABELS: Record<AnnouncementCountdownUnit, { short: string; one: string; many: string }> =
  {
    day: { short: "d", one: "day", many: "days" },
    hour: { short: "h", one: "hour", many: "hours" },
    minute: { short: "m", one: "minute", many: "minutes" },
    second: { short: "s", one: "second", many: "seconds" },
  };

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
      : `${prefix} ${reading.summary.value} ${text(UNIT_LABELS[reading.summary.unit][reading.summary.value === 1 ? "one" : "many"])}`;
  const compactParts = reading.parts.map(
    ({ unit, value }) => `${value}${text(UNIT_LABELS[unit].short)}`,
  );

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
