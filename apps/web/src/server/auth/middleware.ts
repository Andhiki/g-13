import { createMiddleware } from "@tanstack/react-start";
import type { requireAdminSession } from "./service";

type AdminPermission = Parameters<typeof requireAdminSession>[1];

function sessionMiddleware(permission?: AdminPermission) {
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
    recordIncidentUser({
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      role: session.user.role,
    });
    return next({ context: { session } });
  });
}

export const authenticatedMiddleware = sessionMiddleware();

/**
 * Gates a server function behind an admin permission. Resolves the session
 * from the request headers and shares it with the handler as `context.session`.
 */
export function authorize(permission: AdminPermission) {
  return sessionMiddleware(permission);
}
