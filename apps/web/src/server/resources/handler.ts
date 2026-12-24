import { createServerFn } from "@tanstack/react-start";
import { Effect } from "effect";
import { resourcesCacheTag } from "@/cache-policy";
import { projectAdminIdentity } from "../admin/identity";
import { authorize } from "../auth/middleware";
import { runAndPurge } from "../edge-cache";
import { runHandler, validateRequest } from "../runtime";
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

export const createAdminResource = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(CreateResourceInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(resourcesCacheTag, createResource(session.user, data), session.user),
  );

export const updateAdminResource = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(UpdateResourceInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(resourcesCacheTag, updateResource(session.user, data), session.user),
  );

export const changeAdminResourceLifecycle = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(ResourceLifecycleInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(resourcesCacheTag, changeResourceLifecycle(session.user, data), session.user),
  );

export const reorderAdminResources = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(ReorderResourcesInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(resourcesCacheTag, reorderResources(session.user, data), session.user),
  );

export const loadLearningResources = createServerFn({ method: "GET" }).handler(() =>
  runHandler(listPublicResources),
);
