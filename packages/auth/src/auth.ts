import { betterAuth } from "better-auth";
import type { BetterAuthOptions } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { eq } from "drizzle-orm";
import {
  authAccount,
  authRateLimits,
  authSession,
  authUser,
  authVerification,
} from "@g13/db/schema/auth";
import { consumeRateLimit } from "@g13/db/rate-limit";
import type { createDatabase } from "@g13/db/client";
import { userRoles } from "@g13/domain/roles";
import { UserId } from "@g13/domain/users";
import { isAllowlistedAdmin } from "./index";

export type AuthBaseURL =
  | string
  | {
      allowedHosts: string[];
      fallback?: string;
      protocol?: "http" | "https" | "auto";
    };

export type AuthConfiguration = {
  secret: string;
  baseURL: AuthBaseURL;
  trustedOrigins?: string[];
  secureCookies?: boolean;
  githubClientId: string;
  githubClientSecret: string;
  adminEmails?: string[];
  onUserCreated?: (user: {
    id: string;
    name: string;
    email: string;
    role?: string | null;
  }) => Promise<void> | void;
  logger?: BetterAuthOptions["logger"];
  /** Receives every error an auth route throws. */
  onError?: (error: unknown) => void;
};

const isHttpsUrl = (url: string) => new URL(url).protocol === "https:";
const originForHost = (host: string) =>
  `${host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https"}://${host}`;
const defaultTrustedOrigins = (baseURL: AuthBaseURL) =>
  typeof baseURL === "string" ? [new URL(baseURL).origin] : baseURL.allowedHosts.map(originForHost);

function defaultSecureCookies(baseURL: AuthBaseURL) {
  if (typeof baseURL === "string") return isHttpsUrl(baseURL);
  if (baseURL.protocol && baseURL.protocol !== "auto") return baseURL.protocol === "https";
  return baseURL.fallback ? isHttpsUrl(baseURL.fallback) : true;
}

const stripSessionClientMeta = <T extends Record<string, unknown>>(session: T) => ({
  data: { ...session, ipAddress: null, userAgent: null },
});

export function createAuth(db: ReturnType<typeof createDatabase>, config: AuthConfiguration) {
  const adminEmails = (config.adminEmails ?? [])
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

  async function promoteAllowlistedAdmin(userId: UserId) {
    if (adminEmails.length === 0) return;
    const [user] = await db
      .select({
        email: authUser.email,
        emailVerified: authUser.emailVerified,
        role: authUser.role,
      })
      .from(authUser)
      .where(eq(authUser.id, userId))
      .limit(1);
    if (!user || user.role === "admin" || !isAllowlistedAdmin(user, adminEmails)) return;
    await db.update(authUser).set({ role: "admin" }).where(eq(authUser.id, userId));
  }

  return betterAuth({
    secret: config.secret,
    baseURL: config.baseURL,
    trustedOrigins: config.trustedOrigins ?? defaultTrustedOrigins(config.baseURL),
    database: drizzleAdapter(db, {
      provider: "sqlite",
      transaction: false,
      schema: {
        user: authUser,
        session: authSession,
        account: authAccount,
        verification: authVerification,
      },
    }),
    logger: config.logger,
    onAPIError: { onError: config.onError },
    emailAndPassword: { enabled: false },
    socialProviders: {
      github: {
        clientId: config.githubClientId,
        clientSecret: config.githubClientSecret,
        disableSignUp: false,
      },
    },
    user: {
      additionalFields: {
        role: { type: [...userRoles], defaultValue: "user", input: false },
      },
    },
    account: {
      accountLinking: { enabled: false },
      encryptOAuthTokens: true,
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
      cookieCache: { enabled: false },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) =>
            isAllowlistedAdmin(user, adminEmails)
              ? { data: { ...user, role: "admin" } }
              : undefined,
          after: async (user) => {
            if (!config.onUserCreated) return;
            const role = "role" in user && typeof user.role === "string" ? user.role : null;
            await config.onUserCreated({
              id: user.id,
              name: user.name,
              email: user.email,
              role,
            });
          },
        },
      },
      session: {
        create: {
          before: async (session) => {
            await promoteAllowlistedAdmin(UserId.make(session.userId));
            return stripSessionClientMeta(session);
          },
        },
        update: {
          before: async (session) => stripSessionClientMeta(session),
        },
      },
    },
    advanced: {
      // The omahti proxy worker may rewrite the request host, so the auth route
      // normalizes each request to the browser-facing origin and forwards it here
      // through x-forwarded-host/x-forwarded-proto. Client supplied proxy headers
      // are stripped first, and only hosts in allowedHosts are accepted.
      trustedProxyHeaders: true,
      disableOriginCheck: false,
      disableCSRFCheck: false,
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: "lax",
        secure: config.secureCookies ?? defaultSecureCookies(config.baseURL),
      },
    },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 100,
      customRules: { "/sign-in/social": { window: 60, max: 10 } },
      customStorage: {
        consume: async (key, rule) => {
          const now = Date.now();
          const allowed = await consumeRateLimit(db, authRateLimits, {
            secret: config.secret,
            identity: `auth-rate-limit:${key}`,
            limit: rule.max,
            now,
            expiresAt: now + rule.window * 1000,
          });
          return { allowed, retryAfter: allowed ? null : rule.window };
        },
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
