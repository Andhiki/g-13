import type { Actor } from "@g13/domain/users";
import { Clock, Effect } from "effect";
import { canModerate } from "@g13/auth";
import { learningResources } from "@g13/db/schema/learning-resources";
import {
  hasTableRows,
  loadAdminList,
  setSoftDeletedState,
  softDeleteCondition,
  softDeleteStatuses,
} from "../admin/list";
import { Forbidden } from "../http-failure";
import { ResourceActionUnavailable } from "./errors";
import {
  adminResourceSearchColumns,
  applyResourceSortOrders,
  createResourceRecord,
  listResourceSortOrders,
  selectAdminResourceRows,
  updateResourceRecord,
} from "./repository";
import type { ResourceSortUpdate } from "./repository";
import type {
  CreateResourceInput,
  ReorderResourcesInput,
  ResourceLifecycleInput,
  ResourceStatus,
  UpdateResourceInput,
} from "./schemas";

export const inspectResources = Effect.fn("inspectResources")(function* (
  actor: Actor,
  offset: number = 0,
  status: ResourceStatus = "active",
  query: string = "",
) {
  return yield* loadAdminList(
    {
      canView: canModerate,
      statuses: softDeleteStatuses,
      statusCondition: softDeleteCondition(learningResources.deletedAt),
      searchColumns: adminResourceSearchColumns,
      rows: selectAdminResourceRows,
      hasRows: hasTableRows(learningResources),
    },
    actor,
    { offset, status, query },
  );
});

export const createResource = Effect.fn("createResource")(function* (
  actor: Actor,
  input: CreateResourceInput,
) {
  if (!canModerate(actor.role)) return yield* new Forbidden();
  const created = yield* createResourceRecord(input);
  return { id: created.id };
});

export const updateResource = Effect.fn("updateResource")(function* (
  actor: Actor,
  input: UpdateResourceInput,
) {
  yield* Effect.annotateCurrentSpan("resource.id", input.resourceId);
  if (!canModerate(actor.role)) return yield* new Forbidden();
  if (!(yield* updateResourceRecord(input, yield* Clock.currentTimeMillis))) {
    return yield* new ResourceActionUnavailable();
  }
  return { resourceId: input.resourceId };
});

export const changeResourceLifecycle = Effect.fn("changeResourceLifecycle")(function* (
  actor: Actor,
  input: ResourceLifecycleInput,
) {
  yield* Effect.annotateCurrentSpan("resource.id", input.resourceId);
  if (!canModerate(actor.role)) return yield* new Forbidden();
  const now = yield* Clock.currentTimeMillis;
  if (
    !(yield* setSoftDeletedState(learningResources, input.resourceId, input.action, now, {
      updatedAt: new Date(now),
    }))
  ) {
    return yield* new ResourceActionUnavailable();
  }
  return input;
});

export const reorderResources = Effect.fn("reorderResources")(function* (
  actor: Actor,
  input: ReorderResourcesInput,
) {
  if (!canModerate(actor.role)) return yield* new Forbidden();
  const currentRows = yield* listResourceSortOrders([...input.orderedIds]);
  if (currentRows.length !== input.orderedIds.length) {
    return yield* new ResourceActionUnavailable();
  }

  const currentOrder = currentRows.map((row) => row.id);
  const slots = currentRows.map((row) => row.sortOrder);
  const oldIndex = currentOrder.indexOf(input.movedId);
  const newIndex = input.orderedIds.indexOf(input.movedId);
  if (oldIndex < 0 || newIndex < 0) {
    return yield* new ResourceActionUnavailable();
  }

  // A single drag moves one row; every other row keeps its relative order.
  const currentWithoutMoved = currentOrder.filter((id) => id !== input.movedId);
  const nextWithoutMoved = input.orderedIds.filter((id) => id !== input.movedId);
  if (currentWithoutMoved.some((id, index) => id !== nextWithoutMoved[index])) {
    return yield* new ResourceActionUnavailable();
  }

  if (oldIndex === newIndex) return input;

  // Shift the slots of only the rows between the old and new position, and touch only
  // the dragged row so the Updated column does not reset for the whole page.
  const updates: ResourceSortUpdate[] = [
    { id: input.movedId, sortOrder: slots[newIndex], touch: true },
  ];
  if (newIndex > oldIndex) {
    for (let index = oldIndex + 1; index <= newIndex; index++) {
      updates.push({ id: currentOrder[index], sortOrder: slots[index - 1] });
    }
  } else {
    for (let index = newIndex; index < oldIndex; index++) {
      updates.push({ id: currentOrder[index], sortOrder: slots[index + 1] });
    }
  }

  yield* applyResourceSortOrders(updates, yield* Clock.currentTimeMillis);
  return input;
});
