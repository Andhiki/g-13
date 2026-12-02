import { expect, it } from "bun:test";
import { parseAuthEnvironment, parseSubmissionEnvironment } from "./index";

it("fails closed without complete server-only OAuth configuration", () => {
  const config = {
    BETTER_AUTH_SECRET: crypto.randomUUID(),
    BETTER_AUTH_URL: "https://example.test",
    GITHUB_CLIENT_ID: "test-only",
    GITHUB_CLIENT_SECRET: "test-only",
  };
  expect(parseAuthEnvironment(config)).toEqual({
    ...config,
    BETTER_AUTH_ALLOWED_HOSTS: ["example.test"],
    ADMIN_EMAILS: [],
  });
  expect(() => parseAuthEnvironment({})).toThrow();
  expect(() => parseAuthEnvironment({ ...config, BETTER_AUTH_SECRET: "short" })).toThrow();
  expect(() => parseAuthEnvironment({ ...config, GITHUB_CLIENT_SECRET: "" })).toThrow();
  expect(() =>
    parseAuthEnvironment({ ...config, BETTER_AUTH_URL: "http://example.test" }),
  ).toThrow();
  expect(() =>
    parseAuthEnvironment({ ...config, BETTER_AUTH_URL: "http://localhost:5173" }),
  ).not.toThrow();
});

it("parses additional auth hosts for multi-domain deployments", () => {
  const config = {
    BETTER_AUTH_SECRET: crypto.randomUUID(),
    BETTER_AUTH_URL: "https://csugm.omahti.com",
    BETTER_AUTH_ALLOWED_HOSTS: "csugm.omahti.com, csugm.andhiki.tech",
    GITHUB_CLIENT_ID: "test-only",
    GITHUB_CLIENT_SECRET: "test-only",
  };
  expect(parseAuthEnvironment(config).BETTER_AUTH_ALLOWED_HOSTS).toEqual([
    "csugm.omahti.com",
    "csugm.andhiki.tech",
  ]);
  expect(() =>
    parseAuthEnvironment({ ...config, BETTER_AUTH_ALLOWED_HOSTS: "https://example.test" }),
  ).toThrow();
});

it("requires a server rate-limit secret of at least 32 characters", () => {
  expect(() => parseSubmissionEnvironment({})).toThrow();
  expect(() => parseSubmissionEnvironment({ REVIEW_RATE_LIMIT_SECRET: "short" })).toThrow();
  expect(() => parseSubmissionEnvironment(null)).toThrow();
  expect(() => parseSubmissionEnvironment({ REVIEW_RATE_LIMIT_SECRET: 32 })).toThrow();
  expect(
    parseSubmissionEnvironment({ REVIEW_RATE_LIMIT_SECRET: "s".repeat(32) })
      .REVIEW_RATE_LIMIT_SECRET,
  ).toHaveLength(32);
  // Turnstile keys are optional and default to empty strings.
  expect(parseSubmissionEnvironment({ REVIEW_RATE_LIMIT_SECRET: "s".repeat(32) })).toMatchObject({
    TURNSTILE_SITE_KEY: "",
    TURNSTILE_SECRET_KEY: "",
    OPENAI_API_KEY: "",
    GROQ_API_KEY: "",
    LANGFUSE_PUBLIC_KEY: "",
    LANGFUSE_SECRET_KEY: "",
    LANGFUSE_BASE_URL: "",
  });
  expect(
    parseSubmissionEnvironment({
      REVIEW_RATE_LIMIT_SECRET: "s".repeat(32),
      TURNSTILE_SITE_KEY: "  site-key  ",
      TURNSTILE_SECRET_KEY: "  secret-key  ",
    }),
  ).toMatchObject({
    TURNSTILE_SITE_KEY: "site-key",
    TURNSTILE_SECRET_KEY: "secret-key",
    OPENAI_API_KEY: "",
    GROQ_API_KEY: "",
    LANGFUSE_PUBLIC_KEY: "",
    LANGFUSE_SECRET_KEY: "",
    LANGFUSE_BASE_URL: "",
  });
  expect(
    parseSubmissionEnvironment({
      REVIEW_RATE_LIMIT_SECRET: "s".repeat(32),
      OPENAI_API_KEY: "  openai-key  ",
    }).OPENAI_API_KEY,
  ).toBe("openai-key");
  expect(
    parseSubmissionEnvironment({
      REVIEW_RATE_LIMIT_SECRET: "s".repeat(32),
      GROQ_API_KEY: "  groq-key  ",
    }).GROQ_API_KEY,
  ).toBe("groq-key");
});

it("parses optional Langfuse tracing configuration and disables incomplete or invalid pairs", () => {
  const secret = "s".repeat(32);

  // Half-configured key pairs disable tracing without throwing.
  for (const partial of [
    { LANGFUSE_PUBLIC_KEY: "pk-lf-test" },
    { LANGFUSE_SECRET_KEY: "sk-lf-test" },
    { LANGFUSE_PUBLIC_KEY: "pk-lf-test", LANGFUSE_SECRET_KEY: "   " },
    { LANGFUSE_PUBLIC_KEY: "   ", LANGFUSE_SECRET_KEY: "sk-lf-test" },
  ]) {
    expect(
      parseSubmissionEnvironment({ REVIEW_RATE_LIMIT_SECRET: secret, ...partial }),
    ).toMatchObject({
      LANGFUSE_PUBLIC_KEY: "",
      LANGFUSE_SECRET_KEY: "",
      LANGFUSE_BASE_URL: "",
    });
  }

  // Defaults base URL to EU Langfuse Cloud when omitted or blank.
  expect(
    parseSubmissionEnvironment({
      REVIEW_RATE_LIMIT_SECRET: secret,
      LANGFUSE_PUBLIC_KEY: "  pk-lf-test  ",
      LANGFUSE_SECRET_KEY: "  sk-lf-test  ",
      LANGFUSE_BASE_URL: "   ",
    }),
  ).toMatchObject({
    LANGFUSE_PUBLIC_KEY: "pk-lf-test",
    LANGFUSE_SECRET_KEY: "sk-lf-test",
    LANGFUSE_BASE_URL: "https://cloud.langfuse.com",
  });

  // Normalizes trailing slashes on custom HTTPS URLs and allows localhost HTTP.
  expect(
    parseSubmissionEnvironment({
      REVIEW_RATE_LIMIT_SECRET: secret,
      LANGFUSE_PUBLIC_KEY: "pk-lf-test",
      LANGFUSE_SECRET_KEY: "sk-lf-test",
      LANGFUSE_BASE_URL: "  https://us.cloud.langfuse.com///  ",
    }),
  ).toMatchObject({
    LANGFUSE_PUBLIC_KEY: "pk-lf-test",
    LANGFUSE_SECRET_KEY: "sk-lf-test",
    LANGFUSE_BASE_URL: "https://us.cloud.langfuse.com",
  });
  expect(
    parseSubmissionEnvironment({
      REVIEW_RATE_LIMIT_SECRET: secret,
      LANGFUSE_PUBLIC_KEY: "pk-lf-test",
      LANGFUSE_SECRET_KEY: "sk-lf-test",
      LANGFUSE_BASE_URL: "http://localhost:3000/",
    }),
  ).toMatchObject({
    LANGFUSE_BASE_URL: "http://localhost:3000",
  });

  // Malformed or remote non-HTTPS URLs fail open with tracing disabled.
  for (const badUrl of ["not-a-url", "http://langfuse.example.com"]) {
    expect(
      parseSubmissionEnvironment({
        REVIEW_RATE_LIMIT_SECRET: secret,
        LANGFUSE_PUBLIC_KEY: "pk-lf-test",
        LANGFUSE_SECRET_KEY: "sk-lf-test",
        LANGFUSE_BASE_URL: badUrl,
      }),
    ).toMatchObject({
      LANGFUSE_PUBLIC_KEY: "",
      LANGFUSE_SECRET_KEY: "",
      LANGFUSE_BASE_URL: "",
    });
  }
});

it("parses the bootstrap admin allowlist", () => {
  const config = {
    BETTER_AUTH_SECRET: crypto.randomUUID(),
    BETTER_AUTH_URL: "https://csugm.omahti.com",
    ADMIN_EMAILS: "AndhikiAndre@Gmail.com, second@example.test",
    GITHUB_CLIENT_ID: "test-only",
    GITHUB_CLIENT_SECRET: "test-only",
  };
  expect(parseAuthEnvironment(config).ADMIN_EMAILS).toEqual([
    "andhikiandre@gmail.com",
    "second@example.test",
  ]);
  expect(() => parseAuthEnvironment({ ...config, ADMIN_EMAILS: "not-an-email" })).toThrow();
});
