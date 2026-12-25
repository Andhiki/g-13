// Intl formatters are slow to create and lists format one date per row, so each
// configuration is created once at module load and reused.
const relativeFormatters = {
  en: new Intl.RelativeTimeFormat("en", { numeric: "auto" }),
  id: new Intl.RelativeTimeFormat("id", { numeric: "auto" }),
};

const shortDayFormatters = {
  en: new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }),
  id: new Intl.DateTimeFormat("id-ID", { month: "short", day: "numeric" }),
};

const absoluteFormatters = {
  en: new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }),
  id: new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }),
};

const jakartaDateFormatters = {
  en: new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }),
  id: new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }),
};

const monthYearFormatters = {
  en: new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }),
  id: new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" }),
};

const longDateTimeFormatters = {
  en: new Intl.DateTimeFormat("en", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }),
  id: new Intl.DateTimeFormat("id", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }),
};

const langKey = (locale: string): "en" | "id" => (locale === "en" ? "en" : "id");

export function formatRelativeTime(ms: number, locale: string, now = Date.now()): string {
  const key = langKey(locale);
  const diffSeconds = Math.round((ms - now) / 1000);
  const rtf = relativeFormatters[key];

  if (Math.abs(diffSeconds) < 60) return rtf.format(0, "second");
  const diffMinutes = Math.round(diffSeconds / 60);
  if (Math.abs(diffMinutes) < 60) return rtf.format(diffMinutes, "minute");
  const diffHours = Math.round(diffMinutes / 60);
  if (Math.abs(diffHours) < 24) return rtf.format(diffHours, "hour");
  const diffDays = Math.round(diffHours / 24);
  if (Math.abs(diffDays) < 7) return rtf.format(diffDays, "day");
  return shortDayFormatters[key].format(new Date(ms));
}

export function formatAbsoluteTime(ms: number, locale: string): string {
  return absoluteFormatters[langKey(locale)].format(new Date(ms));
}

/** A calendar date without the time. Fixed to Jakarta so server and client render the same day. */
export function formatDate(ms: number, locale: string): string {
  return jakartaDateFormatters[langKey(locale)].format(new Date(ms));
}

export function formatMonthYear(date: Date, locale: string): string {
  return monthYearFormatters[langKey(locale)].format(date);
}

/** A full Jakarta date and time, cached per locale. */
export function formatLongDateTime(date: Date | number | string, locale: string): string {
  return longDateTimeFormatters[langKey(locale)].format(
    date instanceof Date ? date : new Date(date),
  );
}

/** How old something is, in whole days, months, or years. */
export function formatAge(ms: number, locale: string, now = Date.now()): string {
  const rtf = relativeFormatters[langKey(locale)];
  const days = Math.round((ms - now) / 86_400_000);
  if (Math.abs(days) >= 365) return rtf.format(Math.round(days / 365), "year");
  if (Math.abs(days) >= 30) return rtf.format(Math.round(days / 30), "month");
  return rtf.format(days, "day");
}
