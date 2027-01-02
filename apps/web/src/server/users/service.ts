import type { Actor, UserId } from "@g13/domain/users";
import { Clock, Effect } from "effect";
import { canManageUsers } from "@g13/auth";
import { Forbidden } from "../http-failure";
import { Database } from "../database";
import { dispatchNotification } from "../notifications/dispatch";
import { UserNotFound } from "./errors";
import { assignUserRole, getAdminUser, listAdminUsers, selectUserHasRows } from "./repository";
import type { AssignRoleInput, UserStatus } from "./schemas";

export const inspectUsers = Effect.fn("inspectUsers")(function* (
  actor: Actor,
  offset: number = 0,
  status: UserStatus = "all",
) {
  if (!canManageUsers(actor.role)) return yield* new Forbidden();
  // One D1 round trip: the page plus a `limit 1` probe per tab.
  const [rows, allTab, pendingTab, approvedTab] = yield* Database.query((db) =>
    db.batch([
      listAdminUsers(db, offset, status),
      selectUserHasRows(db, "all"),
      selectUserHasRows(db, "pending"),
      selectUserHasRows(db, "approved"),
    ]),
  );
  return {
    rows,
    hasRows: {
      all: allTab.length > 0,
      pending: pendingTab.length > 0,
      approved: approvedTab.length > 0,
    },
  };
});

/** One account, for a link to it from outside the loaded page. */
export const inspectUser = Effect.fn("inspectUser")(function* (actor: Actor, userId: UserId) {
  if (!canManageUsers(actor.role)) return yield* new Forbidden();
  return yield* getAdminUser(userId);
});

export const approveUserRole = Effect.fn("approveUserRole")(function* (
  actor: Actor,
  input: AssignRoleInput,
) {
  yield* Effect.annotateCurrentSpan("target.user.id", input.userId);
  if (!canManageUsers(actor.role) || input.userId === actor.id) return yield* new Forbidden();
  if (!(yield* assignUserRole(actor.id, input, yield* Clock.currentTimeMillis))) {
    return yield* new UserNotFound();
  }
  // Notification delivery never blocks a role change.
  yield* Effect.exit(
    dispatchNotification({
      type: "user.role_updated",
      resourceType: "user",
      resourceId: input.userId,
      actorId: actor.id,
      payload: { role: input.role },
      recipients: { userIds: [input.userId], excludeUserIds: [actor.id] },
    }),
  );
  return { userId: input.userId, role: input.role };
});
