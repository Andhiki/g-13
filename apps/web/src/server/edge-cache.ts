import { cache } from "cloudflare:workers";
import type { Effect } from "effect";
import type { Actor } from "@g13/domain/users";
import { logDependencyFailure } from "./dependency-failure";
import type { HttpFailure } from "./http-failure";
import { runHandler } from "./runtime";
import type { AppServices } from "./runtime";

/** Runs an edit, then drops every edge copy under a Workers Cache tag, so the next load shows it. */
export async function runAndPurge<A, E extends HttpFailure>(
  tag: string,
  program: Effect.Effect<A, E, AppServices>,
  actor?: Actor,
): Promise<A> {
  const result = await runHandler(program, actor);
  await purge(tag);
  return result;
}

async function purge(tag: string) {
  if (import.meta.env.DEV || import.meta.env.MODE === "local-e2e") return;
  // The edit is already saved; a failed purge only delays it until the edge entry expires.
  const reason = (await purgeFailure(tag)) && (await purgeFailure(tag));
  if (reason) logDependencyFailure({ dependency: "edge-cache", reason, tag });
}

/** Purges once. Returns why it failed, or null when it worked. */
async function purgeFailure(tag: string): Promise<string | null> {
  try {
    const { success, errors } = await cache.purge({ tags: [tag] });
    if (success) return null;
    return errors.map(({ code, message }) => `${code}: ${message}`).join("; ") || "purge_failed";
  } catch (error) {
    return error instanceof Error ? error.message || error.name : "unknown_error";
  }
}
