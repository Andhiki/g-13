import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from "bun:test";
import { runWithFetch } from "@/test/http";
import type { FetchStub } from "@/test/http";
import { verifyTurnstileToken } from "./turnstile";

function verify(input: Parameters<typeof verifyTurnstileToken>[0], stub: FetchStub) {
  return runWithFetch(verifyTurnstileToken(input), stub);
}

let logged = spyOn(console, "error");
beforeEach(() => {
  logged = spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => logged.mockRestore());

/** Expects `CaptchaUnavailable`, and one log line that holds nothing but the listed fields. */
async function expectUnavailable(
  verification: Promise<boolean>,
  reason: string,
  httpStatus?: number,
) {
  await expect(verification).rejects.toMatchObject({ code: "UNAVAILABLE", message: reason });
  expect(logged.mock.calls).toEqual([
    [{ event: "dependency_failure", dependency: "turnstile", reason, httpStatus }],
  ]);
  logged.mockClear();
}

describe("verifyTurnstileToken", () => {
  it("posts the token to Siteverify and returns true on success", async () => {
    const received: { url?: string; body?: FormData } = {};
    const ok = await verify(
      { secret: "secret-key", token: "token-value", remoteip: "2001:db8:0:1::7" },
      async (request) => {
        received.url = request.url;
        received.body = await request.formData();
        return Response.json({ success: true });
      },
    );

    expect(ok).toBe(true);
    expect(received.url).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
    expect(received.body?.get("secret")).toBe("secret-key");
    expect(received.body?.get("response")).toBe("token-value");
    expect(received.body?.get("remoteip")).toBe("2001:db8:0:1::7");
  });

  it("returns false when Siteverify reports failure", async () => {
    expect(
      await verify({ secret: "s", token: "t" }, async () =>
        Response.json({ success: false, "error-codes": ["invalid-input-response"] }),
      ),
    ).toBe(false);
  });

  it("returns false for an empty token without calling the network", async () => {
    const stub = mock(async () => Response.json({ success: true }));
    expect(await verify({ secret: "s", token: "   " }, stub)).toBe(false);
    expect(stub).not.toHaveBeenCalled();
    expect(logged).not.toHaveBeenCalled();
  });

  it("is unavailable without a secret, without calling the network", async () => {
    const stub = mock(async () => Response.json({ success: true }));
    await expectUnavailable(verify({ secret: "", token: "t" }, stub), "missing_secret");
    expect(stub).not.toHaveBeenCalled();
  });

  it("is unavailable on a non-ok response, a malformed body, a refused secret, or a network error", async () => {
    await expectUnavailable(
      verify({ secret: "s", token: "t" }, async () =>
        Response.json({ success: true }, { status: 500 }),
      ),
      "http_500",
      500,
    );
    await expectUnavailable(
      verify({ secret: "s", token: "t" }, async () => Response.json({ success: "yes" })),
      "invalid_response",
      200,
    );
    await expectUnavailable(
      verify({ secret: "s", token: "t" }, async () =>
        Response.json({ success: false, "error-codes": ["invalid-input-secret"] }, { status: 400 }),
      ),
      "invalid-input-secret",
      400,
    );
    await expectUnavailable(
      verify({ secret: "s", token: "t" }, async () => {
        throw new Error("network down");
      }),
      "fetch_failed",
    );
  });

  it("is unavailable when the request times out", async () => {
    await expectUnavailable(
      verify(
        { secret: "s", token: "t", timeoutMs: 10 },
        (request) =>
          new Promise<Response>((_resolve, reject) => {
            request.signal.addEventListener("abort", () => reject(new Error("aborted")));
          }),
      ),
      "timeout",
    );
  });
});
