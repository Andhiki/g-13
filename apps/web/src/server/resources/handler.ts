import { createServerFn } from "@tanstack/react-start";
import { cache } from "cloudflare:workers";
import { Effect } from "effect";
import { resourcesCacheTag } from "@/cache-policy";
import type { Actor } from "@g13/domain/users";
import { projectAdminIdentity } from "../admin/identity";
import { authorize } from "../auth/middleware";
import type { HttpFailure } from "../http-failure";
import { runHandler, validateRequest } from "../runtime";
import type { AppServices } from "../runtime";
import { listPublicResources } from "./repository";
import {
  CreateResourceInput,
  ReorderResourcesInput,
  ResourceLifecycleInput,
  ResourcePageInput,
  UpdateResourceInput,
} from "./schemas";
import {
  changeResourceLifecycle,
  createResource,
  inspectResources,
  reorderResources,
  updateResource,
} from "./service";

export const loadAdminResources = createServerFn({ method: "GET" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(ResourcePageInput))
  .handler(({ data, context: { session } }) =>
    runHandler(
      inspectResources(session.user, data.offset, data.status, data.query).pipe(
        Effect.map((page) => ({ ...page, identity: projectAdminIdentity(session.user) })),
      ),
      session.user,
    ),
  );

/** Drops the cached public resources page everywhere so the next load shows an edit. */
async function purgeResourcesCache() {
  if (import.meta.env.DEV || import.meta.env.MODE === "local-e2e") return;
  // The edit is already saved; a failed purge only delays it until the edge entry expires.
  const result = await cache.purge({ tags: [resourcesCacheTag] }).catch((error: unknown) => ({
    success: false,
    errors: [error],
  }));
  if (!result.success) console.error("Resources cache purge failed", result.errors);
}

async function runAndPurge<A, E extends HttpFailure>(
  program: Effect.Effect<A, E, AppServices>,
  actor: Actor,
) {
  const result = await runHandler(program, actor);
  await purgeResourcesCache();
  return result;
}

export const createAdminResource = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(CreateResourceInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(createResource(session.user, data), session.user),
  );

export const updateAdminResource = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(UpdateResourceInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(updateResource(session.user, data), session.user),
  );

export const changeAdminResourceLifecycle = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(ResourceLifecycleInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(changeResourceLifecycle(session.user, data), session.user),
  );

export const reorderAdminResources = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(ReorderResourcesInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(reorderResources(session.user, data), session.user),
  );

export const loadLearningResources = createServerFn({ method: "GET" }).handler(() =>
  runHandler(listPublicResources),
);
