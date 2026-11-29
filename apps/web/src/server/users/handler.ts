import { createServerFn } from "@tanstack/react-start";
import { Effect } from "effect";
import { projectAdminIdentity } from "../admin/identity";
import { authorize } from "../auth/middleware";
import { runHandler } from "../runtime";
import { AssignRoleInput, UserPageInput } from "./schemas";
import { approveUserRole, inspectUsers } from "./service";

export const loadAdminUsers = createServerFn({ method: "GET" })
  .middleware([authorize("manage-users")])
  .validator(UserPageInput)
  .handler(({ data, context: { session } }) =>
    runHandler(
      inspectUsers(session.user, data.offset, data.status).pipe(
        Effect.map((page) => ({ ...page, identity: projectAdminIdentity(session.user) })),
      ),
    ),
  );

export const changeUserRole = createServerFn({ method: "POST" })
  .middleware([authorize("manage-users")])
  .validator(AssignRoleInput)
  .handler(({ data, context: { session } }) => runHandler(approveUserRole(session.user, data)));
