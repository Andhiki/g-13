import { describe, expect, it, spyOn } from "bun:test";
import { Cause, Effect, Exit } from "effect";
import { failureResponse, Forbidden, InvalidInput, Unauthenticated } from "./http-failure";
import { failureCode, invalidInputMessage } from "./failure-code";
import type { HttpFailure } from "./http-failure";
import { RequesterUnknown, ReviewRateLimited } from "./reviews/errors";

async function responseOf(program: Effect.Effect<unknown, HttpFailure>) {
  const exit = await Effect.runPromiseExit(program);
  if (Exit.isSuccess(exit)) throw new Error("Expected the program to fail");
  return failureResponse(exit.cause);
}

describe("failureResponse", () => {
  it("reports a declared failure with its status, code, details and headers", async () => {
    expect(await responseOf(new Forbidden())).toEqual({
      status: 403,
      body: { code: "FORBIDDEN" },
      headers: {},
    });

    const resetAt = Date.now() + 90_000;
    const limited = await responseOf(new ReviewRateLimited({ resetAt }));
    expect(limited.status).toBe(429);
    expect(limited.body).toEqual({ code: "RATE_LIMITED", resetAt });
    expect(Number(limited.headers["Retry-After"])).toBeWithin(89, 91);
  });

  it("masks defects and rejected promises as INTERNAL_ERROR without their message", async () => {
    const log = spyOn(console, "error").mockImplementation(() => {});
    try {
      const secret = "no such table: lecturer_reviews_secret";
      for (const program of [
        Effect.die(new Error(secret)),
        Effect.promise(() => Promise.reject(new Error(secret))),
        Effect.failCause(Cause.interrupt()),
      ]) {
        const response = await responseOf(program);
        expect(response).toEqual({ status: 500, body: { code: "INTERNAL_ERROR" }, headers: {} });
        expect(JSON.stringify(response)).not.toContain(secret);
      }
      expect(log).toHaveBeenCalledTimes(3);
    } finally {
      log.mockRestore();
    }
  });

  it("hands undeclared and 5xx failures to the reporter instead of logging them", () => {
    const log = spyOn(console, "error").mockImplementation(() => {});
    try {
      const reported: string[] = [];
      const response = failureResponse(Cause.die(new Error("no such table: secret")), (cause) =>
        reported.push(Cause.pretty(cause)),
      );
      expect(response).toEqual({ status: 500, body: { code: "INTERNAL_ERROR" }, headers: {} });
      expect(reported).toHaveLength(1);
      expect(reported[0]).toContain("no such table: secret");
      expect(log).not.toHaveBeenCalled();

      const unavailable = failureResponse(Cause.fail(new RequesterUnknown()), (cause) =>
        reported.push(Cause.pretty(cause)),
      );
      expect(unavailable).toEqual({ status: 503, body: { code: "UNAVAILABLE" }, headers: {} });
      expect(reported).toHaveLength(2);
      expect(reported[1]).toContain("RequesterUnknown");

      const unreachable = () => {
        throw new Error("a declared 4xx failure must not reach the reporter");
      };
      expect(failureResponse(Cause.fail(new Forbidden()), unreachable).status).toBe(403);
    } finally {
      log.mockRestore();
    }
  });
});

describe("invalid input", () => {
  it("answers a rejected payload with a 400 carrying the first issue's message", async () => {
    const message = "The English title must be 160 characters or fewer.";
    const response = await responseOf(new InvalidInput({ message }));
    expect(response).toEqual({
      status: 400,
      body: { code: "INVALID_INPUT", message },
      headers: {},
    });
    expect(invalidInputMessage(response.body)).toBe(message);
  });

  it("shows only invalid-input messages, never other failures", () => {
    expect(invalidInputMessage({ code: "FORBIDDEN" })).toBeUndefined();
    expect(invalidInputMessage({ code: "INTERNAL_ERROR", message: "secret" })).toBeUndefined();
    expect(invalidInputMessage(new Error("raw issue list"))).toBeUndefined();
    expect(invalidInputMessage({ code: "INVALID_INPUT", message: "   " })).toBeUndefined();
    expect(invalidInputMessage("not an error")).toBeUndefined();
  });
});

describe("sign-in failures", () => {
  it("share the declared-failure shape the dashboard loaders branch on", async () => {
    const signedOut = await responseOf(new Unauthenticated());
    expect(signedOut).toEqual({ status: 401, body: { code: "UNAUTHENTICATED" }, headers: {} });
    expect(failureCode(signedOut.body)).toBe("UNAUTHENTICATED");
    expect(failureCode((await responseOf(new Forbidden())).body)).toBe("FORBIDDEN");
  });

  it("reads no code from anything a server function did not report", () => {
    expect(failureCode(new Response("Access denied", { status: 403 }))).toBeUndefined();
    expect(failureCode(new Error("network down"))).toBeUndefined();
    expect(failureCode({ code: 403 })).toBeUndefined();
    expect(failureCode({ code: "rate-limit" })).toBeUndefined();
    expect(failureCode(null)).toBeUndefined();
  });
});
