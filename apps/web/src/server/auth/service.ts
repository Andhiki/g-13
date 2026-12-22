import { createAuth } from "@g13/auth/server";
import { hasPermission } from "@g13/auth";
import type { Permission } from "@g13/auth";
import { createDatabase } from "@g13/db/client";
import { parseAuthEnvironment } from "@g13/env";
import { UserId } from "@g13/domain/users";
import { env } from "cloudflare:workers";
import { Effect } from "effect";
import { dispatchNotification } from "../notifications/dispatch";
import { Forbidden, Unauthenticated } from "../http-failure";
import { rejectRequest, runBackground } from "../runtime";

let cachedAuth: ReturnType<typeof buildAuth> | undefined;
let cachedConfig: ReturnType<typeof parseAuthEnvironment> | undefined;

// Bindings and secrets are fixed for the isolate, so build Better Auth once and reuse it
// instead of paying its setup cost on every protected request.
export function requestAuth() {
  cachedAuth ??= buildAuth();
  return cachedAuth;
}

export function requestAuthConfig() {
  cachedConfig ??= parseAuthEnvironment(env);
  return cachedConfig;
}

function buildAuth() {
  const config = requestAuthConfig();
  const db = createDatabase(env.DB);
  return createAuth(db, {
    secret: config.BETTER_AUTH_SECRET,
    baseURL: {
      allowedHosts: config.BETTER_AUTH_ALLOWED_HOSTS,
      fallback: config.BETTER_AUTH_URL,
      protocol: "auto",
    },
    secureCookies: new URL(config.BETTER_AUTH_URL).protocol === "https:",
    adminEmails: config.ADMIN_EMAILS,
    githubClientId: config.GITHUB_CLIENT_ID,
    githubClientSecret: config.GITHUB_CLIENT_SECRET,
    onUserCreated: async (user) => {
      if (user.role && user.role !== "user") return;
      const userId = UserId.make(user.id);
      // Notification delivery never blocks sign-up.
      await runBackground(
        Effect.exit(
          dispatchNotification({
            type: "user.pending_approval",
            resourceType: "user",
            resourceId: userId,
            actorId: userId,
            payload: { userName: user.name, userEmail: user.email },
            dedupeKey: `user.pending_approval:${user.id}`,
            recipients: { roles: ["admin"], excludeUserIds: [userId] },
          }),
        ),
      );
    },
  });
}

export async function requireAuthenticatedSession(headers: Headers) {
  const session = await requestAuth().api.getSession({
    headers,
    query: { disableCookieCache: true },
  });
  if (!session) return rejectRequest(new Unauthenticated());
  return { ...session, user: { ...session.user, id: UserId.make(session.user.id) } };
}

export async function requireAdminSession(headers: Headers, permission: Permission) {
  const session = await requireAuthenticatedSession(headers);
  if (!hasPermission(session.user.role, permission)) {
    return rejectRequest(new Forbidden());
  }
  return session;
}
