import { failureCode } from "@/server/failure-code";

/** The toast for a relation field whose save failed. */
export function relationSaveError(error: unknown): string {
  return failureCode(error) === "CONFLICT"
    ? "A linked record was deleted. Refresh to see the latest records."
    : "Could not save the change. Refresh and try again.";
}
