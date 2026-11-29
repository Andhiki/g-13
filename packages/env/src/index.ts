import { Schema } from "effect";

const hostPattern =
  /^(?:\*\.)?[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*(?::\d{2,5})?$/i;
const emailPattern = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;

const DEFAULT_LANGFUSE_BASE_URL = "https://cloud.langfuse.com";

/** HTTPS, or plain HTTP on localhost for local development. */
function isAuthUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" ||
      (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))
    );
  } catch {
    return false;
  }
}

function parseLangfuseBaseUrl(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return DEFAULT_LANGFUSE_BASE_URL;
  return isAuthUrl(trimmed) ? trimmed.replace(/\/+$/, "") : null;
}

const required = Schema.String.check(Schema.isMinLength(1));
const secret = Schema.String.check(Schema.isMinLength(32));

const RawAuthEnvironment = Schema.Struct({
  BETTER_AUTH_SECRET: secret,
  BETTER_AUTH_URL: Schema.String.check(
    Schema.makeFilter((value: string) =>
      isAuthUrl(value) ? undefined : "Use a valid URL with HTTPS except on localhost",
    ),
  ),
  BETTER_AUTH_ALLOWED_HOSTS: Schema.optional(Schema.String),
  ADMIN_EMAILS: Schema.optional(Schema.String),
  GITHUB_CLIENT_ID: required,
  GITHUB_CLIENT_SECRET: required,
});

const RawSubmissionEnvironment = Schema.Struct({
  REVIEW_RATE_LIMIT_SECRET: secret,
  TURNSTILE_SITE_KEY: Schema.optional(Schema.String),
  TURNSTILE_SECRET_KEY: Schema.optional(Schema.String),
  OPENAI_API_KEY: Schema.optional(Schema.String),
  GROQ_API_KEY: Schema.optional(Schema.String),
  LANGFUSE_PUBLIC_KEY: Schema.optional(Schema.String),
  LANGFUSE_SECRET_KEY: Schema.optional(Schema.String),
  LANGFUSE_BASE_URL: Schema.optional(Schema.String),
});

function commaList(value: string | undefined, normalize: (entry: string) => string): string[] {
  return (value ?? "")
    .split(",")
    .map((entry) => normalize(entry.trim()))
    .filter(Boolean);
}

export type AuthEnvironment = {
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL: string;
  BETTER_AUTH_ALLOWED_HOSTS: string[];
  ADMIN_EMAILS: string[];
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
};

/** Parses the auth bindings; throws on anything missing or malformed. */
export function parseAuthEnvironment(input: unknown): AuthEnvironment {
  const parsed = Schema.decodeUnknownSync(RawAuthEnvironment)(input);
  const configuredHosts = commaList(parsed.BETTER_AUTH_ALLOWED_HOSTS, (host) => host.toLowerCase());
  const allowedHosts =
    configuredHosts.length > 0 ? configuredHosts : [new URL(parsed.BETTER_AUTH_URL).host];
  const invalidHosts = allowedHosts.filter((host) => !hostPattern.test(host));
  if (invalidHosts.length > 0) {
    throw new Error(`Invalid BETTER_AUTH_ALLOWED_HOSTS entry: ${invalidHosts.join(", ")}`);
  }
  const adminEmails = commaList(parsed.ADMIN_EMAILS, (email) => email.toLowerCase());
  const invalidEmails = adminEmails.filter((email) => !emailPattern.test(email));
  if (invalidEmails.length > 0) {
    throw new Error(`Invalid ADMIN_EMAILS entry: ${invalidEmails.join(", ")}`);
  }
  return {
    BETTER_AUTH_SECRET: parsed.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: parsed.BETTER_AUTH_URL,
    BETTER_AUTH_ALLOWED_HOSTS: allowedHosts,
    ADMIN_EMAILS: adminEmails,
    GITHUB_CLIENT_ID: parsed.GITHUB_CLIENT_ID,
    GITHUB_CLIENT_SECRET: parsed.GITHUB_CLIENT_SECRET,
  };
}

/** Parses the review submission bindings; optional keys default to empty strings. */
export function parseSubmissionEnvironment(input: unknown): {
  REVIEW_RATE_LIMIT_SECRET: string;
  TURNSTILE_SITE_KEY: string;
  TURNSTILE_SECRET_KEY: string;
  OPENAI_API_KEY: string;
  GROQ_API_KEY: string;
  LANGFUSE_PUBLIC_KEY: string;
  LANGFUSE_SECRET_KEY: string;
  LANGFUSE_BASE_URL: string;
} {
  const parsed = Schema.decodeUnknownSync(RawSubmissionEnvironment)(input);
  const langfusePublicKey = parsed.LANGFUSE_PUBLIC_KEY?.trim() ?? "";
  const langfuseSecretKey = parsed.LANGFUSE_SECRET_KEY?.trim() ?? "";
  const langfuseBaseUrl = parseLangfuseBaseUrl(parsed.LANGFUSE_BASE_URL);
  const langfuseEnabled =
    langfusePublicKey.length > 0 && langfuseSecretKey.length > 0 && langfuseBaseUrl !== null;

  return {
    REVIEW_RATE_LIMIT_SECRET: parsed.REVIEW_RATE_LIMIT_SECRET,
    TURNSTILE_SITE_KEY: parsed.TURNSTILE_SITE_KEY?.trim() ?? "",
    TURNSTILE_SECRET_KEY: parsed.TURNSTILE_SECRET_KEY?.trim() ?? "",
    OPENAI_API_KEY: parsed.OPENAI_API_KEY?.trim() ?? "",
    GROQ_API_KEY: parsed.GROQ_API_KEY?.trim() ?? "",
    LANGFUSE_PUBLIC_KEY: langfuseEnabled ? langfusePublicKey : "",
    LANGFUSE_SECRET_KEY: langfuseEnabled ? langfuseSecretKey : "",
    LANGFUSE_BASE_URL: langfuseEnabled ? langfuseBaseUrl : "",
  };
}
