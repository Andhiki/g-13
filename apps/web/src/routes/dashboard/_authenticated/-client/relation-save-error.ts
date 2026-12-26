import { actionError } from "./action-error";

/** The message under a relation field whose save failed. */
export function relationSaveError(error: unknown): string {
  return actionError(error, "Could not save the change.", {
    CONFLICT: "A linked record was deleted. Refresh to see the latest records.",
  });
}
