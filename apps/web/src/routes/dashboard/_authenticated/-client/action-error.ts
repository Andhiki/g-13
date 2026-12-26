import { failureCode } from "@/server/failure-code";
import type { FailureCode } from "@/server/failure-code";

/**
 * Why a dashboard save failed and what to do next. Never tells the moderator to refresh: the
 * form still holds what they typed. `reasons` names the codes a screen can explain better.
 */
export function actionError(
  error: unknown,
  fallback: string,
  reasons: Partial<Record<FailureCode, string>> = {},
): string {
  const code = failureCode(error);
  const reason = code && reasons[code];
  if (reason) return reason;
  if (code === "UNAUTHENTICATED") {
    return "Your session ended. Sign in again in another tab, then try again here.";
  }
  if (code === "FORBIDDEN") return "Your role no longer allows this. Ask an admin for access.";
  return `${fallback} Check your connection and try again.`;
}

/** For a record another moderator changed first; the list behind the dialog reloads. */
export const alreadyChanged = "Someone changed this first. Close this to see the latest version.";
