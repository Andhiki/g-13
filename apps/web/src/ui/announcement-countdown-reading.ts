export type AnnouncementCountdownUnit = "day" | "hour" | "minute" | "second";
type AnnouncementCountdownPart = { unit: AnnouncementCountdownUnit; value: number };

export type AnnouncementCountdownReading =
  | { state: "happening-now" }
  | {
      state: "countdown";
      parts: AnnouncementCountdownPart[];
      summary: AnnouncementCountdownPart | "less-than-minute";
    };

const second = 1000;
const minute = 60 * second;
const hour = 60 * minute;
const day = 24 * hour;

const compoundUnits = [
  { major: "day", majorMs: day, minor: "hour", minorMs: hour },
  { major: "hour", majorMs: hour, minor: "minute", minorMs: minute },
] as const;

export function resolveAnnouncementCountdown(
  countdownAt: number,
  now: number,
): AnnouncementCountdownReading {
  const remaining = countdownAt - now;
  if (remaining <= 0) return { state: "happening-now" };

  for (const { major, majorMs, minor, minorMs } of compoundUnits) {
    if (remaining < majorMs) continue;
    const majorValue = Math.floor(remaining / majorMs);
    const minorValue = Math.floor((remaining % majorMs) / minorMs);
    return {
      state: "countdown",
      parts: [
        { unit: major, value: majorValue },
        ...(minorValue > 0 ? [{ unit: minor, value: minorValue }] : []),
      ],
      summary: { unit: major, value: majorValue },
    };
  }

  if (remaining >= minute) {
    const part = { unit: "minute" as const, value: Math.floor(remaining / minute) };
    return { state: "countdown", parts: [part], summary: part };
  }

  return {
    state: "countdown",
    parts: [{ unit: "second", value: Math.ceil(remaining / second) }],
    summary: "less-than-minute",
  };
}
