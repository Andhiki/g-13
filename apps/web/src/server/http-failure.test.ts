import { describe, expect, it, spyOn } from "bun:test";
import { Cause, Effect, Exit } from "effect";
import { failureResponse, Forbidden, type HttpFailure } from "./http-failure";
import { ReviewRateLimited } from "./reviews/errors";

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
    expect(limited.body).toEqual({ code: "rate-limit", resetAt });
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
});
