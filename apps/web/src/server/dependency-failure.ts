/**
 * Logs that an outside service failed, as one `dependency_failure` event in Workers Logs.
 * `reason` must be a code or a service's own error text, never review text, a token, or an IP.
 */
export function logDependencyFailure(failure: {
  dependency: "turnstile" | "openai" | "groq" | "notifications" | "edge-cache";
  reason: string;
  httpStatus?: number;
  /** The cache tag a failed purge left in place. */
  tag?: string;
}): void {
  console.error({ event: "dependency_failure", ...failure });
}
