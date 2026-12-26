import { UserId } from "@g13/domain/users";
import { expect, it, spyOn } from "bun:test";
import { Schema } from "effect";
import { createAuth } from "@g13/auth/server";
import { authRateLimits, authSession, authUser } from "@g13/db/schema/auth";
import { eq } from "drizzle-orm";
import { withTestDatabase } from "../database.test-support";
import type { TestDatabase } from "../database.test-support";
import { makeAuthUser } from "../fixtures.test-support";
import { prepareAuthRequest } from "./request";

const decodeRedirect = Schema.decodeUnknownSync(Schema.Struct({ url: Schema.String }));

type GitHubProfile = {
  id: number;
  login: string;
  name: string;
  email: string;
  verified?: boolean;
  accessToken?: string;
};

async function withMockedGitHub<A>(
  profile: () => GitHubProfile,
  use: (tokenRequests: URLSearchParams[]) => Promise<A>,
): Promise<A> {
  const realFetch = globalThis.fetch;
  const tokenRequests: URLSearchParams[] = [];
  const fetchFixture = Object.assign(
    async (...[input, init]: Parameters<typeof fetch>) => {
      const url = input instanceof Request ? input.url : String(input);
      const current = profile();
      if (url === "https://github.com/login/oauth/access_token") {
        if (init?.body instanceof URLSearchParams) tokenRequests.push(init.body);
        else if (typeof init?.body === "string") tokenRequests.push(new URLSearchParams(init.body));
        else if (input instanceof Request) {
          tokenRequests.push(new URLSearchParams(await input.clone().text()));
        }
        return Response.json({
          access_token: current.accessToken ?? "oauth-integration-fixture",
          token_type: "bearer",
          scope: "read:user,user:email",
        });
      }
      if (url === "https://api.github.com/user") {
        return Response.json({
          id: current.id,
          login: current.login,
          name: current.name,
          email: current.email,
          avatar_url: null,
        });
      }
      if (url === "https://api.github.com/user/emails") {
        return Response.json([
          { email: current.email, primary: true, verified: current.verified ?? true },
        ]);
      }
      return realFetch(input, init);
    },
    { preconnect: realFetch.preconnect },
  );
  const mockFetch = spyOn(globalThis, "fetch").mockImplementation(fetchFixture);
  try {
    return await use(tokenRequests);
  } finally {
    mockFetch.mockRestore();
  }
}

function createTestAuth(
  db: TestDatabase,
  overrides: Partial<Parameters<typeof createAuth>[1]> = {},
) {
  return createAuth(db, {
    secret: crypto.randomUUID(),
    baseURL: "http://localhost:3000",
    githubClientId: "integration-test-only",
    githubClientSecret: "integration-test-only",
    ...overrides,
  });
}

function extractCookies(response: Response) {
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
}

function startSocialSignIn(
  auth: ReturnType<typeof createAuth>,
  options: {
    baseUrl?: string;
    origin?: string;
    ip?: string;
    cookie?: string;
    callbackURL?: string;
    additionalData?: Record<string, unknown>;
  } = {},
) {
  const baseUrl = options.baseUrl ?? "http://localhost:3000";
  const headers: Record<string, string> = {
    "content-type": "application/json",
    origin: options.origin ?? baseUrl,
  };
  if (options.ip) headers["cf-connecting-ip"] = options.ip;
  if (options.cookie) headers.cookie = options.cookie;
  return auth.handler(
    new Request(`${baseUrl}/api/auth/sign-in/social`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        provider: "github",
        callbackURL: options.callbackURL ?? "/dashboard",
        ...(options.additionalData ? { additionalData: options.additionalData } : null),
      }),
    }),
  );
}

function oauthCallback(
  auth: ReturnType<typeof createAuth>,
  options: { baseUrl?: string; state: string; cookie: string; ip: string },
) {
  const baseUrl = options.baseUrl ?? "http://localhost:3000";
  return auth.handler(
    new Request(
      `${baseUrl}/api/auth/callback/github?code=fixture&state=${encodeURIComponent(options.state)}`,
      { headers: { cookie: options.cookie, "cf-connecting-ip": options.ip } },
    ),
  );
}

it("creates only unprivileged GitHub accounts and rejects forged OAuth state", () => {
  let githubId = 12_345;
  let githubEmail = "github@example.test";
  return withTestDatabase((db) =>
    withMockedGitHub(
      () => ({
        id: githubId,
        login: "integration-fixture",
        name: "Integration Fixture",
        email: githubEmail,
      }),
      async () => {
        const auth = createTestAuth(db);
        const signIn = await startSocialSignIn(auth, {
          ip: "192.0.2.1",
          callbackURL: "/dashboard/lecturer-reviews",
          additionalData: { role: "admin" },
        });
        expect(signIn.status).toBe(200);
        const result = decodeRedirect(await signIn.json());
        const state = new URL(result.url).searchParams.get("state");
        expect(state).toBeTruthy();
        const cookies = extractCookies(signIn);
        const forged = await oauthCallback(auth, {
          state: "forged",
          cookie: cookies,
          ip: "192.0.2.1",
        });
        expect(forged.headers.get("location")).toContain("error=state_mismatch");
        expect(await db.select().from(authUser)).toEqual([]);
        const callback = await oauthCallback(auth, {
          state: state ?? "",
          cookie: cookies,
          ip: "192.0.2.1",
        });
        expect(callback.status).toBe(302);
        expect(callback.headers.get("location")).toBe("/dashboard/lecturer-reviews");
        const [user] = await db.select().from(authUser);
        expect(user.role).toBe("user");
        expect(user.emailVerified).toBe(true);
        const sessionCookies = extractCookies(callback);
        const headers = new Headers({ cookie: sessionCookies, origin: "http://localhost:3000" });
        expect((await auth.api.getSession({ headers }))?.user.role).toBe("user");
        await auth.handler(
          new Request("http://localhost:3000/api/auth/update-user", {
            method: "POST",
            headers: { ...Object.fromEntries(headers), "content-type": "application/json" },
            body: JSON.stringify({ role: "admin" }),
          }),
        );
        expect((await auth.api.getSession({ headers }))?.user.role).toBe("user");
        const untrusted = await startSocialSignIn(auth, {
          origin: "https://untrusted.example.test",
          cookie: sessionCookies,
          callbackURL: "/dashboard/lecturer-reviews",
        });
        expect(untrusted.status).toBe(403);
        await db.insert(authUser).values(
          makeAuthUser("existing-admin", {
            name: "Existing Admin",
            email: "existing@example.test",
            emailVerified: true,
            role: "admin",
            createdAt: new Date(),
          }),
        );
        githubId = 54_321;
        githubEmail = "existing@example.test";
        const linkingAttempt = await startSocialSignIn(auth, {
          ip: "192.0.2.3",
          callbackURL: "/dashboard/lecturer-reviews",
        });
        const linkingData = decodeRedirect(await linkingAttempt.json());
        const linkingState = new URL(linkingData.url).searchParams.get("state");
        const linkingCallback = await oauthCallback(auth, {
          state: linkingState ?? "",
          cookie: extractCookies(linkingAttempt),
          ip: "192.0.2.3",
        });
        expect(linkingCallback.headers.get("location")).toContain("error=account_not_linked");
        expect(
          await db
            .select()
            .from(authSession)
            .where(eq(authSession.userId, UserId.make("existing-admin"))),
        ).toEqual([]);
        for (let attempt = 0; attempt < 11; attempt++) {
          const limited = await startSocialSignIn(auth, {
            ip: "192.0.2.2",
            callbackURL: "/dashboard/lecturer-reviews",
          });
          expect(limited.status).toBe(attempt < 10 ? 200 : 429);
        }
        const limits = await db.select().from(authRateLimits);
        expect(limits.length).toBeGreaterThan(0);
        expect(limits.every((row) => /^[a-f0-9]{64}$/.test(row.key))).toBe(true);
      },
    ),
  );
}, 30_000);

it(
  "derives the OAuth callback from the request host for each allowed domain",
  () =>
    withTestDatabase(async (db) => {
      const auth = createTestAuth(db, {
        baseURL: {
          allowedHosts: ["csugm.omahti.com", "csugm.andhiki.tech"],
          fallback: "https://csugm.omahti.com",
        },
        secureCookies: true,
      });
      for (const host of ["csugm.omahti.com", "csugm.andhiki.tech"]) {
        const response = await startSocialSignIn(auth, {
          baseUrl: `https://${host}`,
          ip: "192.0.2.10",
        });
        expect(response.status).toBe(200);
        const { url } = decodeRedirect(await response.json());
        expect(new URL(url).searchParams.get("redirect_uri")).toBe(
          `https://${host}/api/auth/callback/github`,
        );
      }
    }),
  30_000,
);

it(
  "completes sign-in on the browser host when a proxy only forwards Origin and cookies",
  () =>
    withTestDatabase((db) =>
      withMockedGitHub(
        () => ({
          id: 77_001,
          login: "proxy-user",
          name: "Proxy User",
          email: "proxy@example.test",
          accessToken: "proxy-fixture",
        }),
        async (tokenRequests) => {
          const allowedHosts = ["csugm.omahti.com", "csugm.andhiki.tech"];
          const auth = createTestAuth(db, {
            baseURL: { allowedHosts, fallback: "https://csugm.omahti.com" },
            secureCookies: true,
          });

          const signInRequest = prepareAuthRequest(
            new Request("https://csugm.andhiki.tech/api/auth/sign-in/social", {
              method: "POST",
              headers: {
                "content-type": "application/json",
                origin: "https://csugm.omahti.com",
                "cf-connecting-ip": "192.0.2.12",
              },
              body: JSON.stringify({ provider: "github", callbackURL: "/dashboard" }),
            }),
            allowedHosts,
          );
          expect(signInRequest.request.headers.get("x-forwarded-host")).toBe("csugm.omahti.com");

          const signIn = await auth.handler(signInRequest.request);
          expect(signIn.status).toBe(200);
          const { url } = decodeRedirect(await signIn.json());
          expect(new URL(url).searchParams.get("redirect_uri")).toBe(
            "https://csugm.omahti.com/api/auth/callback/github",
          );
          const state = new URL(url).searchParams.get("state");
          const cookies = extractCookies(signIn);

          const callbackRequest = prepareAuthRequest(
            new Request(
              `https://csugm.andhiki.tech/api/auth/callback/github?code=fixture&state=${encodeURIComponent(state ?? "")}`,
              {
                headers: {
                  cookie: `${cookies}; g13-auth-origin=https%3A%2F%2Fcsugm.omahti.com`,
                  "cf-connecting-ip": "192.0.2.12",
                },
              },
            ),
            allowedHosts,
          );
          expect(callbackRequest.origin).toBe("https://csugm.omahti.com");

          const callback = await auth.handler(callbackRequest.request);
          expect(callback.status).toBe(302);
          expect(callback.headers.get("location")).toBe("/dashboard");
          expect(tokenRequests.at(-1)?.get("redirect_uri")).toBe(
            "https://csugm.omahti.com/api/auth/callback/github",
          );
          expect(
            callback.headers
              .getSetCookie()
              .some((cookie) => cookie.startsWith("better-auth.session_token=")),
          ).toBe(true);
        },
      ),
    ),
  30_000,
);

it("promotes allowlisted bootstrap emails at sign-in only once GitHub has verified them", () => {
  let verified = false;
  return withTestDatabase((db) =>
    withMockedGitHub(
      () => ({
        id: 90_001,
        login: "bootstrap",
        name: "Bootstrap Admin",
        email: "bootstrap@example.test",
        verified,
        accessToken: "fixture",
      }),
      async () => {
        const auth = createTestAuth(db, { adminEmails: ["bootstrap@example.test"] });
        const signIn = async () => {
          const started = await startSocialSignIn(auth, { ip: "192.0.2.20" });
          expect(started.status).toBe(200);
          const { url } = decodeRedirect(await started.json());
          const state = new URL(url).searchParams.get("state");
          const callback = await oauthCallback(auth, {
            state: state ?? "",
            cookie: extractCookies(started),
            ip: "192.0.2.20",
          });
          expect(callback.status).toBe(302);
          const [user] = await db.select().from(authUser);
          return { email: user.email, role: user.role };
        };

        // Neither sign-up nor a later sign-in promotes an address GitHub has not verified.
        expect(await signIn()).toEqual({ email: "bootstrap@example.test", role: "user" });
        expect(await signIn()).toEqual({ email: "bootstrap@example.test", role: "user" });
        verified = true;
        expect(await signIn()).toEqual({ email: "bootstrap@example.test", role: "admin" });
      },
    ),
  );
}, 30_000);

it(
  "rejects tampered, expired, and signed-out session cookies",
  () =>
    withTestDatabase((db) =>
      withMockedGitHub(
        () => ({
          id: 88_001,
          login: "session-fixture",
          name: "Session Fixture",
          email: "session@example.test",
        }),
        async () => {
          const auth = createTestAuth(db);
          const started = await startSocialSignIn(auth, { ip: "192.0.2.30" });
          expect(started.status).toBe(200);
          const { url } = decodeRedirect(await started.json());
          const state = new URL(url).searchParams.get("state") ?? "";
          const callback = await oauthCallback(auth, {
            state,
            cookie: extractCookies(started),
            ip: "192.0.2.30",
          });
          expect(callback.status).toBe(302);
          const sessionCookies = extractCookies(callback);
          const getSession = (cookie: string) =>
            auth.api.getSession({
              headers: new Headers({ cookie, origin: "http://localhost:3000" }),
              query: { disableCookieCache: true },
            });

          expect((await getSession(sessionCookies))?.user.email).toBe("session@example.test");
          expect(await getSession(`${sessionCookies}x`)).toBeNull();
          expect(await getSession("better-auth.session_token=forged.signature")).toBeNull();

          const signOut = await auth.handler(
            new Request("http://localhost:3000/api/auth/sign-out", {
              method: "POST",
              headers: {
                cookie: sessionCookies,
                origin: "http://localhost:3000",
                "content-type": "application/json",
              },
              body: "{}",
            }),
          );
          expect(signOut.status).toBe(200);
          expect(await getSession(sessionCookies)).toBeNull();

          // A freshly issued session whose database expiry has passed must also be rejected.
          const secondStart = await startSocialSignIn(auth, { ip: "192.0.2.31" });
          const secondState =
            new URL(decodeRedirect(await secondStart.json()).url).searchParams.get("state") ?? "";
          const secondCallback = await oauthCallback(auth, {
            state: secondState,
            cookie: extractCookies(secondStart),
            ip: "192.0.2.31",
          });
          const expiredCookies = extractCookies(secondCallback);
          expect((await getSession(expiredCookies))?.user.email).toBe("session@example.test");
          await db.update(authSession).set({ expiresAt: new Date(Date.now() - 60_000) });
          expect(await getSession(expiredCookies)).toBeNull();
        },
      ),
    ),
  30_000,
);
