import { createMiddleware } from "@tanstack/react-start";
import type { requireAdminSession } from "./service";

export const authenticatedMiddleware = createMiddleware({ type: "function" }).server(
  async ({ next }) => {
    const [{ getRequestHeaders }, { requireAuthenticatedSession }, { recordIncidentUser }] =
      await Promise.all([
        import("@tanstack/react-start/server"),
        import("./service"),
        import("../incidents/capture"),
      ]);
    const session = await requireAuthenticatedSession(getRequestHeaders());
    recordIncidentUser({
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      role: session.user.role,
    });
    return next({ context: { session } });
  },
);

type AdminPermission = Parameters<typeof requireAdminSession>[1];

/**
 * Gates a server function behind an admin permission. Resolves the session
 * from the request headers and shares it with the handler as `context.session`.
 */
export function authorize(permission: AdminPermission) {
  return createMiddleware({ type: "function" }).server(async ({ next }) => {
    const [{ getRequestHeaders }, { requireAdminSession }, { recordIncidentUser }] =
      await Promise.all([
        import("@tanstack/react-start/server"),
        import("./service"),
        import("../incidents/capture"),
      ]);
    const session = await requireAdminSession(getRequestHeaders(), permission);
    recordIncidentUser({
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      role: session.user.role,
    });
    return next({ context: { session } });
  });
}
