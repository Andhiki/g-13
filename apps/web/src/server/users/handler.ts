import { createServerFn } from "@tanstack/react-start";
import { authorize } from "../auth/middleware";
import { runAdminPage, runHandler, validateRequest } from "../runtime";
import { AssignRoleInput, UserPageInput } from "./schemas";
import { approveUserRole, inspectUsers } from "./service";

export const loadAdminUsers = createServerFn({ method: "GET" })
  .middleware([authorize("manage-users")])
  .validator(validateRequest(UserPageInput))
  .handler(({ data, context: { session } }) =>
    runAdminPage(inspectUsers(session.user, data.offset, data.status), session.user),
  );

export const changeUserRole = createServerFn({ method: "POST" })
  .middleware([authorize("manage-users")])
  .validator(validateRequest(AssignRoleInput))
  .handler(({ data, context: { session } }) =>
    runHandler(approveUserRole(session.user, data), session.user),
  );
