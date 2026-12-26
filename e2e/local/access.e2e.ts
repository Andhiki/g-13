import { expect } from "e2e";
import { test as browserTest } from "@e2e-dev/web";
import { holdToConfirm } from "../fixtures/dashboard.ts";
import { seedPendingAccount } from "../fixtures/database.ts";
import { test } from "../fixtures/local-test.ts";
import { localOrigin } from "../local-worker.ts";
import { protectedRoutes } from "../routes.ts";

const homeURL = /\/dashboard\/?(?:[?#]|$)/;
const queueURL = /\/dashboard\/lecturer-reviews\/?(?:[?#]|$)/;
const loginURL = /\/dashboard\/login\/?(?:[?#]|$)/;

for (const path of protectedRoutes) {
  browserTest(
    `${path} redirects signed-out visitors to sign-in`,
    async ({ app, browser, screen }) => {
      await app.open(path);
      await expect(browser).toHaveURL(loginURL);
      await expect(screen.getByRole("button", { name: "Sign in with GitHub" })).toBeVisible();
    },
  );
}

browserTest(
  "GitHub sign-in starts the real isolated OAuth handoff",
  async ({ app, browser, screen }) => {
    await browser.route("https://github.com/login/oauth/authorize**", (route) =>
      route.fulfill({ status: 200, body: "GitHub OAuth handoff" }),
    );
    await app.open("/dashboard/login");
    await screen.getByRole("button", { name: "Sign in with GitHub" }).click();
    await expect(browser).toHaveURL(/^https:\/\/github\.com\/login\/oauth\/authorize\?/);
    const url = new URL(await browser.url());
    expect(url.searchParams.get("client_id")).toBe("isolated-e2e-client");
    expect(url.searchParams.get("redirect_uri")).toBe(
      new URL("/api/auth/callback/github", app.baseUrl).href,
    );
    expect(url.searchParams.get("state")).toBeTruthy();
  },
);

for (const role of ["maintainer", "admin"] as const) {
  test(`${role} lands on moderation and sees role-appropriate navigation`, async ({
    app,
    browser,
    screen,
    signIn,
  }) => {
    await signIn(role);
    for (const path of ["/dashboard", "/dashboard/login"]) {
      await app.open(path);
      await expect(browser).toHaveURL(homeURL);
      await expect(screen.getByRole("heading", { name: "Welcome back, Fixture" })).toBeVisible();
    }
    const navigation = screen.getByRole("navigation", { name: "Moderation sections" });
    await expect(navigation.getByRole("link", { name: "Courses" })).toBeVisible();
    await expect(navigation.getByRole("link", { name: "User access" })).toBeVisible({
      visible: role === "admin",
    });
    await expect(navigation.getByRole("link", { name: "Announcements" })).toBeVisible({
      visible: role === "admin",
    });
  });
}

test("Expired and regular sessions cannot open moderation", async ({
  app,
  browser,
  screen,
  signIn,
}) => {
  await signIn("maintainer", { expired: true });
  await app.open("/dashboard");
  await expect(browser).toHaveURL(loginURL);
  await expect(screen.getByRole("button", { name: "Sign in with GitHub" })).toBeVisible();
  await signIn("user");
  await app.open("/dashboard");
  await expect(browser).toHaveURL(loginURL);
  await expect(screen.getByText("Your account is awaiting approval.")).toBeVisible();
});

test("A maintainer cannot open user management directly", async ({
  app,
  browser,
  screen,
  signIn,
}) => {
  await signIn("maintainer");
  await app.open("/dashboard/users");
  await expect(browser).toHaveURL(queueURL);
  await expect(screen.getByRole("heading", { name: "User access" })).toBeHidden();
});

test("Tampered cookies and unauthorized direct server-function requests are rejected without caching", async ({
  app,
  browser,
  screen,
  signIn,
}) => {
  await browser.clearCookies();
  await browser.setCookies([
    {
      name: "better-auth.session_token",
      value: "tampered.invalid-signature",
      url: app.baseUrl,
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
  await app.open("/dashboard");
  await expect(browser).toHaveURL(loginURL);
  await expect(screen.getByRole("button", { name: "Sign in with GitHub" })).toBeVisible();

  const tamperedSession = await fetch(new URL("/api/auth/get-session", app.baseUrl), {
    headers: { cookie: "better-auth.session_token=tampered.invalid-signature" },
  });
  expect(tamperedSession.status).toBe(200);
  expect(tamperedSession.headers.get("cache-control")).toBe("no-store");
  expect(tamperedSession.headers.get("cdn-cache-control")).toBeNull();
  expect(await tamperedSession.text()).toBe("null");

  await signIn("admin");
  await app.open("/dashboard");
  await expect(screen.getByRole("heading", { name: "Welcome back, Fixture" })).toBeVisible();
  let captured: { url: string; method: string; headers: Record<string, string> } | undefined;
  await browser.route("**/_serverFn/**", async (route) => {
    const decoded = decodeURIComponent(route.request.url);
    if (
      !captured &&
      route.request.method === "GET" &&
      decoded.includes("offset") &&
      decoded.includes("status")
    ) {
      const headers: Record<string, string> = { origin: app.baseUrl };
      for (const name of ["accept", "x-tsr-serverfn", "sec-fetch-site"]) {
        const value = route.request.headers[name];
        if (value) headers[name] = value;
      }
      captured = { url: route.request.url, method: route.request.method, headers };
    }
    await route.continue();
  });
  await screen
    .getByRole("navigation", { name: "Moderation sections" })
    .getByRole("link", { name: "User access" })
    .click();
  await expect(screen.getByRole("heading", { name: "User access" })).toBeVisible();
  if (!captured) throw new Error("Expected clicking User access to call loadAdminUsers");

  // Signed-out and tampered requests must get 401 before reaching the handler.
  for (const cookie of ["", "better-auth.session_token=tampered.invalid-signature"]) {
    const response = await fetch(captured.url, {
      method: captured.method,
      headers: cookie ? { ...captured.headers, cookie } : captured.headers,
    });
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("cdn-cache-control")).toBeNull();
    expect(await response.text()).toContain("UNAUTHENTICATED");
  }

  // A maintainer's cookie must be rejected with 403 on an admin-only server function.
  await signIn("maintainer");
  const maintainerCookies = (await browser.cookies())
    .map(({ name, value }) => `${name}=${value}`)
    .join("; ");
  const forbidden = await fetch(captured.url, {
    method: captured.method,
    headers: { ...captured.headers, cookie: maintainerCookies },
  });
  expect(forbidden.status).toBe(403);
  expect(forbidden.headers.get("cache-control")).toBe("no-store");
  expect(forbidden.headers.get("cdn-cache-control")).toBeNull();
  expect(await forbidden.text()).toContain("FORBIDDEN");
});

test("Admin grants and revokes access and can cancel a role change", async ({
  app,
  browser,
  screen,
  signIn,
}) => {
  await signIn("admin");
  await app.open("/dashboard/users");
  await expect(screen.getByRole("heading", { name: "User access" })).toBeVisible();
  const inspect = screen.getByRole("button", { name: /inspect account fixture user/i });
  const account = screen.getByRole("article").filter({ has: inspect });
  await inspect.click();
  const change = screen.getByRole("button", { name: /^approve account$|^change role$/i }).first();
  await change.click();
  const roles = screen.getByRole("radiogroup", { name: "Choose role" });
  await roles.getByRole("radio", { name: /maintainer/i }).click();
  await screen.getByRole("button", { name: "Approve", exact: true }).click();
  const confirmation = screen.getByRole("dialog", { name: "Confirm role change" });
  await confirmation.getByRole("button", { name: "Cancel" }).click();
  await expect(confirmation).toBeHidden();
  await expect(account.getByText("Pending", { exact: true })).toBeVisible();

  if (!(await roles.isVisible())) await change.click();
  await roles.getByRole("radio", { name: /maintainer/i }).click();
  await screen.getByRole("button", { name: "Approve", exact: true }).click();
  await confirmation.getByRole("button", { name: /^(confirm|approve|save role)$/i }).click();
  await expect(account.getByText("maintainer", { exact: true })).toBeVisible();
  await signIn("user");
  await app.open("/dashboard");
  await expect(browser).toHaveURL(homeURL);

  await signIn("admin");
  await app.open("/dashboard/users");
  await inspect.click();
  await screen.getByRole("button", { name: "Change role" }).click();
  await roles.getByRole("radio", { name: /^(user|regular user|no access)/i }).click();
  await screen.getByRole("button", { name: "Save role" }).click();
  await holdToConfirm(screen, "Revoke access", /^hold to revoke access$/i);
  await expect(account.getByText("Pending", { exact: true })).toBeVisible();
  await screen.getByRole("button", { name: /inspect account fixture admin/i }).click();
  await expect(screen.getByRole("button", { name: "Change role" })).toBeHidden();
  await signIn("user");
  await app.open("/dashboard");
  await expect(screen.getByText("Your account is awaiting approval.")).toBeVisible();
});

test("An access request opens the account that asked, not the first one waiting", async ({
  app,
  screen,
  signIn,
}) => {
  await seedPendingAccount(localOrigin(app.baseUrl), "e2e-first", "A First Applicant");
  await signIn("admin");
  await app.open("/dashboard");
  await screen
    .getByRole("region", { name: "Access requests" })
    .getByRole("link", { name: /fixture user/i })
    .click();
  const details = screen.getByRole("complementary", { name: "Selected account details" });
  await expect(details.getByRole("heading", { name: "Fixture user" })).toBeVisible();

  await app.open("/dashboard/notifications");
  await screen
    .getByRole("listitem")
    .filter({ hasText: "Fixture user" })
    .getByRole("link", { name: /buka detail|open details/i })
    .click();
  await expect(details.getByRole("heading", { name: "Fixture user" })).toBeVisible();
});
