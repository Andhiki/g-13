import { createServerFn } from "@tanstack/react-start";
import { Effect } from "effect";
import { projectAdminIdentity } from "../admin/operation";
import { authorize } from "../auth/middleware";
import { runHandler } from "../runtime";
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
import { validateResourceInput } from "./validation";

export const loadAdminResources = createServerFn({ method: "GET" })
  .middleware([authorize("moderate")])
  .validator(validateResourceInput(ResourcePageInput))
  .handler(({ data, context: { session } }) =>
    runHandler(
      inspectResources(session.user, data.offset, data.status, data.query).pipe(
        Effect.map((page) => ({ ...page, identity: projectAdminIdentity(session.user) })),
      ),
    ),
  );

export const createAdminResource = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateResourceInput(CreateResourceInput))
  .handler(({ data, context: { session } }) => runHandler(createResource(session.user, data)));

export const updateAdminResource = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateResourceInput(UpdateResourceInput))
  .handler(({ data, context: { session } }) => runHandler(updateResource(session.user, data)));

export const changeAdminResourceLifecycle = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateResourceInput(ResourceLifecycleInput))
  .handler(({ data, context: { session } }) =>
    runHandler(changeResourceLifecycle(session.user, data)),
  );

export const reorderAdminResources = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateResourceInput(ReorderResourcesInput))
  .handler(({ data, context: { session } }) => runHandler(reorderResources(session.user, data)));

export const loadLearningResources = createServerFn({ method: "GET" }).handler(() =>
  runHandler(listPublicResources()),
);
