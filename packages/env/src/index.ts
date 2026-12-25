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
      (url.protocol === "http:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1"))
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
const optionalString = Schema.optional(Schema.String);
const trimmed = (value: string | undefined) => value?.trim() ?? "";

const RawAuthEnvironment = Schema.Struct({
  BETTER_AUTH_SECRET: secret,
  BETTER_AUTH_URL: Schema.String.check(
    Schema.makeFilter((value: string) =>
      isAuthUrl(value) ? undefined : "Use a valid URL with HTTPS except on localhost",
    ),
  ),
  BETTER_AUTH_ALLOWED_HOSTS: optionalString,
  ADMIN_EMAILS: optionalString,
  GITHUB_CLIENT_ID: required,
  GITHUB_CLIENT_SECRET: required,
});

const RawSubmissionEnvironment = Schema.Struct({
  REVIEW_RATE_LIMIT_SECRET: secret,
  TURNSTILE_SITE_KEY: optionalString,
  TURNSTILE_SECRET_KEY: optionalString,
  OPENAI_API_KEY: optionalString,
  GROQ_API_KEY: optionalString,
  LANGFUSE_PUBLIC_KEY: optionalString,
  LANGFUSE_SECRET_KEY: optionalString,
  LANGFUSE_BASE_URL: optionalString,
});

function parseValidatedList(
  value: string | undefined,
  pattern: RegExp,
  name: string,
  fallback: string[] = [],
): string[] {
  const configured = (value ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  const items = configured.length > 0 ? configured : fallback;
  const invalid = items.filter((entry) => !pattern.test(entry));
  if (invalid.length > 0) throw new Error(`Invalid ${name} entry: ${invalid.join(", ")}`);
  return items;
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
  return {
    BETTER_AUTH_SECRET: parsed.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: parsed.BETTER_AUTH_URL,
    BETTER_AUTH_ALLOWED_HOSTS: parseValidatedList(
      parsed.BETTER_AUTH_ALLOWED_HOSTS,
      hostPattern,
      "BETTER_AUTH_ALLOWED_HOSTS",
      [new URL(parsed.BETTER_AUTH_URL).host],
    ),
    ADMIN_EMAILS: parseValidatedList(parsed.ADMIN_EMAILS, emailPattern, "ADMIN_EMAILS"),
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
  const langfusePublicKey = trimmed(parsed.LANGFUSE_PUBLIC_KEY);
  const langfuseSecretKey = trimmed(parsed.LANGFUSE_SECRET_KEY);
  const langfuseBaseUrl = parseLangfuseBaseUrl(parsed.LANGFUSE_BASE_URL);
  const langfuseEnabled =
    langfusePublicKey.length > 0 && langfuseSecretKey.length > 0 && langfuseBaseUrl !== null;

  return {
    REVIEW_RATE_LIMIT_SECRET: parsed.REVIEW_RATE_LIMIT_SECRET,
    TURNSTILE_SITE_KEY: trimmed(parsed.TURNSTILE_SITE_KEY),
    TURNSTILE_SECRET_KEY: trimmed(parsed.TURNSTILE_SECRET_KEY),
    OPENAI_API_KEY: trimmed(parsed.OPENAI_API_KEY),
    GROQ_API_KEY: trimmed(parsed.GROQ_API_KEY),
    LANGFUSE_PUBLIC_KEY: langfuseEnabled ? langfusePublicKey : "",
    LANGFUSE_SECRET_KEY: langfuseEnabled ? langfuseSecretKey : "",
    LANGFUSE_BASE_URL: langfuseEnabled ? langfuseBaseUrl : "",
  };
}
