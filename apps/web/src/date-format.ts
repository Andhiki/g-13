// Intl formatters are slow to create and lists format one date per row, so each
// configuration is created once and reused.
const relativeFormatters = new Map<string, Intl.RelativeTimeFormat>();
const dateTimeFormatters = new Map<string, Intl.DateTimeFormat>();

function relative(lang: "en" | "id"): Intl.RelativeTimeFormat {
  let formatter = relativeFormatters.get(lang);
  if (!formatter) {
    formatter = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
    relativeFormatters.set(lang, formatter);
  }
  return formatter;
}

function dateTime(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale}:${JSON.stringify(options)}`;
  let formatter = dateTimeFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, options);
    dateTimeFormatters.set(key, formatter);
  }
  return formatter;
}

export function formatRelativeTime(ms: number, locale: string, now = Date.now()): string {
  const diffSeconds = Math.round((ms - now) / 1000);
  const absSeconds = Math.abs(diffSeconds);
  const lang = locale === "en" ? "en" : "id";
  const rtf = relative(lang);

  if (absSeconds < 60) {
    return rtf.format(0, "second");
  }
  const diffMinutes = Math.round(diffSeconds / 60);
  if (Math.abs(diffMinutes) < 60) {
    return rtf.format(diffMinutes, "minute");
  }
  const diffHours = Math.round(diffMinutes / 60);
  if (Math.abs(diffHours) < 24) {
    return rtf.format(diffHours, "hour");
  }
  const diffDays = Math.round(diffHours / 24);
  if (Math.abs(diffDays) < 7) {
    return rtf.format(diffDays, "day");
  }
  return dateTime(lang === "en" ? "en-US" : "id-ID", { month: "short", day: "numeric" }).format(
    new Date(ms),
  );
}

export function formatAbsoluteTime(ms: number, locale: string): string {
  return dateTime(locale === "en" ? "en-US" : "id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(ms));
}

/** A calendar date without the time. Fixed to Jakarta so server and client render the same day. */
export function formatDate(ms: number, locale: string): string {
  return dateTime(locale === "en" ? "en-US" : "id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(ms));
}

export function formatMonthYear(date: Date, locale: string): string {
  return dateTime(locale === "en" ? "en-US" : "id-ID", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** A full Jakarta date and time, cached per locale. */
export function formatLongDateTime(date: Date | number | string, locale: string): string {
  return dateTime(locale, {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(date instanceof Date ? date : new Date(date));
}

/** How old something is, in whole days, months, or years. */
export function formatAge(ms: number, locale: string, now = Date.now()): string {
  const rtf = relative(locale === "en" ? "en" : "id");
  const days = Math.round((ms - now) / 86_400_000);
  if (Math.abs(days) >= 365) return rtf.format(Math.round(days / 365), "year");
  if (Math.abs(days) >= 30) return rtf.format(Math.round(days / 30), "month");
  return rtf.format(days, "day");
}
