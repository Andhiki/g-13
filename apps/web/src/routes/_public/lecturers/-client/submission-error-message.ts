import { failureCode } from "@/server/failure-code";
import type { FailureCode } from "@/server/failure-code";

const SUBMISSION_ERROR_MESSAGES: Partial<Record<FailureCode, string>> = {
  CAPTCHA_REJECTED: "Security verification failed. Please try again.",
  NOT_FOUND: "The lecturer or course may no longer be available. Refresh the page and try again.",
  UNAVAILABLE:
    "Your review was not sent because of a problem on our side. Nothing you wrote is lost. Submit it again in a few minutes.",
};

type Text = (key: string, values?: Record<string, unknown>) => string;

/** When a `RATE_LIMITED` failure's allowance renews, or null for anything else. */
function rateLimitResetAt(error: unknown): number | null {
  if (failureCode(error) !== "RATE_LIMITED") return null;
  if (typeof error !== "object" || error === null || !("resetAt" in error)) return null;
  const { resetAt } = error;
  return typeof resetAt === "number" && Number.isFinite(resetAt) ? resetAt : null;
}

function formatResetTime(timestamp: number): string {
  const reset = new Date(timestamp);
  return `${String(reset.getHours()).padStart(2, "0")}:${String(reset.getMinutes()).padStart(2, "0")}`;
}

function rateLimitMessage(error: unknown, text: Text, messageKey: string): string | null {
  const resetAt = rateLimitResetAt(error);
  return resetAt === null ? null : text(messageKey, { time: formatResetTime(resetAt) });
}

export function submissionErrorMessage(error: unknown, text: Text) {
  const limit = rateLimitMessage(error, text, "Submission limit reached. Resets at {{time}}.");
  if (limit) return limit;
  const code = failureCode(error);
  const key = code ? SUBMISSION_ERROR_MESSAGES[code] : undefined;
  return key
    ? text(key)
    : text("Could not confirm submission. Refresh the page before trying again.");
}

export function likeErrorMessage(error: unknown, text: Text) {
  return (
    rateLimitMessage(error, text, "Like limit reached. Resets at {{time}}.") ??
    text("Could not update like. Please try again.")
  );
}
