import { createMiddleware } from "@tanstack/react-start";
import type { Permission } from "@g13/auth";

function sessionMiddleware(permission?: Permission) {
  return createMiddleware({ type: "function" }).server(async ({ next }) => {
    const [
      { getRequestHeaders },
      { requireAdminSession, requireAuthenticatedSession },
      { recordIncidentUser },
    ] = await Promise.all([
      import("@tanstack/react-start/server"),
      import("./service"),
      import("../incidents/capture"),
    ]);
    const headers = getRequestHeaders();
    const session = permission
      ? await requireAdminSession(headers, permission)
      : await requireAuthenticatedSession(headers);
    recordIncidentUser(session.user);
    return next({ context: { session } });
  });
}

export const authenticatedMiddleware = sessionMiddleware();

/**
 * Gates a server function behind an admin permission. Resolves the session
 * from the request headers and shares it with the handler as `context.session`.
 */
export function authorize(permission: Permission) {
  return sessionMiddleware(permission);
}
