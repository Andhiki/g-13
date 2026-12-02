export type AnnouncementCountdownUnit = "day" | "hour" | "minute" | "second";
export type AnnouncementCountdownPart = { unit: AnnouncementCountdownUnit; value: number };

export type AnnouncementCountdownReading =
  | { state: "happening-now" }
  | {
      state: "countdown";
      parts: AnnouncementCountdownPart[];
      summary: AnnouncementCountdownPart | "less-than-minute";
    };

const second = 1_000;
const minute = 60 * second;
const hour = 60 * minute;
const day = 24 * hour;

export function resolveAnnouncementCountdown(
  countdownAt: number,
  now: number,
): AnnouncementCountdownReading {
  const remaining = countdownAt - now;
  if (remaining <= 0) return { state: "happening-now" };

  if (remaining >= day) {
    const days = Math.floor(remaining / day);
    const hours = Math.floor((remaining % day) / hour);
    return {
      state: "countdown",
      parts: [
        { unit: "day", value: days },
        ...(hours > 0 ? [{ unit: "hour" as const, value: hours }] : []),
      ],
      summary: { unit: "day", value: days },
    };
  }

  if (remaining >= hour) {
    const hours = Math.floor(remaining / hour);
    const minutes = Math.floor((remaining % hour) / minute);
    return {
      state: "countdown",
      parts: [
        { unit: "hour", value: hours },
        ...(minutes > 0 ? [{ unit: "minute" as const, value: minutes }] : []),
      ],
      summary: { unit: "hour", value: hours },
    };
  }

  if (remaining >= minute) {
    const minutes = Math.floor(remaining / minute);
    const part = { unit: "minute" as const, value: minutes };
    return { state: "countdown", parts: [part], summary: part };
  }

  return {
    state: "countdown",
    parts: [{ unit: "second", value: Math.ceil(remaining / second) }],
    summary: "less-than-minute",
  };
}
