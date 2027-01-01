import { cache } from "cloudflare:workers";
import type { Effect } from "effect";
import type { Actor } from "@g13/domain/users";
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
  const result = await cache.purge({ tags: [tag] }).catch((error: unknown) => ({
    success: false,
    errors: [error],
  }));
  if (!result.success) console.error(`Purging the ${tag} cache tag failed`, result.errors);
}
