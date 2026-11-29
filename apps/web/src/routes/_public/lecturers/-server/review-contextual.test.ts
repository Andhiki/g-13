import { expect, it } from "bun:test";
import {
  createQwenModerationProvider,
  GROQ_ENDPOINT,
  GROQ_MODEL,
  screenReviewContext,
} from "./review-contextual";

type GroqFetcher = (input: string, init?: RequestInit) => Promise<Response>;

function groqResponse(content: unknown) {
  return new Response(
    JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }),
    { status: 200 },
  );
}

it("sends the review and chosen name as separate fields in one strict-JSON request", async () => {
  let calls = 0;
  const result = await createQwenModerationProvider("fake-test-key", async (url, init) => {
    calls += 1;
    expect(url).toBe(GROQ_ENDPOINT);
    expect(init?.method).toBe("POST");
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer fake-test-key");
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    const request = JSON.parse(String(init?.body)) as {
      model: string;
      response_format: { json_schema: { strict: boolean } };
      messages: { role: string; content: string }[];
    };
    expect(request.model).toBe(GROQ_MODEL);
    expect(request.response_format.json_schema.strict).toBe(true);
    expect(JSON.parse(request.messages[1]!.content)).toEqual({
      review: "Kritik biasa tentang cara mengajar.",
      chosen_display_name: "Mahasiswa",
    });
    return groqResponse({ review: "clear", chosen_name: "clear" });
  })({ body: "Kritik biasa tentang cara mengajar.", displayName: "Mahasiswa" });

  expect(result).toBe("clear");
  expect(calls).toBe(1);
});

it("sends a null chosen name for anonymous reviews", async () => {
  let request: unknown;
  const result = await createQwenModerationProvider("fake-test-key", async (_url, init) => {
    request = JSON.parse(String(init?.body));
    return groqResponse({ review: "clear", chosen_name: null });
  })({ body: "Materi kuliah jelas." });

  expect(result).toBe("clear");
  expect((request as { messages: { content: string }[] }).messages[1]!.content).toBe(
    JSON.stringify({ review: "Materi kuliah jelas.", chosen_display_name: null }),
  );
});

it("treats a flag or uncertain decision on either field as contextual", async () => {
  const cases = [
    [{ review: "flag", chosen_name: "clear" }, "contextual"],
    [{ review: "clear", chosen_name: "flag" }, "contextual"],
    [{ review: "uncertain", chosen_name: "clear" }, "contextual"],
    [{ review: "clear", chosen_name: "uncertain" }, "contextual"],
    [{ review: "flag", chosen_name: "uncertain" }, "contextual"],
    [{ review: "clear", chosen_name: "clear" }, "clear"],
  ] as const;

  for (const [content, expected] of cases) {
    const result = await createQwenModerationProvider("fake-test-key", async () =>
      groqResponse(content),
    )({ body: "A review.", displayName: "A name" });
    expect(result).toBe(expected);
  }
});

it("does not call Groq without an API key", async () => {
  let calls = 0;
  const provider = createQwenModerationProvider("", async () => {
    calls += 1;
    return groqResponse({ review: "clear", chosen_name: null });
  });
  expect(await provider({ body: "A review." })).toBe("unscorable");
  expect(calls).toBe(0);
});

it.each([
  ["non-2xx", async () => new Response("rate limited", { status: 429 })],
  ["invalid provider JSON", async () => new Response("not json", { status: 200 })],
  ["empty choices", async () => new Response(JSON.stringify({ choices: [] }), { status: 200 })],
  [
    "message without content",
    async () => new Response(JSON.stringify({ choices: [{ message: {} }] }), { status: 200 }),
  ],
  [
    "invalid model JSON",
    async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: "not json" } }] }), {
        status: 200,
      }),
  ],
  [
    "non-object model output",
    async () =>
      new Response(
        JSON.stringify({ choices: [{ message: { content: JSON.stringify("hello") } }] }),
        {
          status: 200,
        },
      ),
  ],
  ["invalid decision", async () => groqResponse({ review: "maybe", chosen_name: "clear" })],
  ["missing field", async () => groqResponse({ review: "clear" })],
  ["name presence mismatch", async () => groqResponse({ review: "clear", chosen_name: "flag" })],
])("fails closed to unscorable for %s", async (_label, fetcher) => {
  const provider = createQwenModerationProvider("fake-test-key", fetcher as GroqFetcher);
  expect(await provider({ body: "A review." })).toBe("unscorable");
});

it("fails closed when the request times out or throws", async () => {
  const timeout = createQwenModerationProvider("fake-test-key", async () => {
    throw new DOMException("The operation timed out.", "TimeoutError");
  });
  const failed = createQwenModerationProvider("fake-test-key", async () => {
    throw new Error("network unavailable");
  });
  expect(await timeout({ body: "A review." })).toBe("unscorable");
  expect(await failed({ body: "A review." })).toBe("unscorable");
});

it("fails closed when a provider throws inside screening", async () => {
  expect(
    await screenReviewContext({ body: "A review." }, async () => {
      throw new Error("provider unavailable");
    }),
  ).toBe("unscorable");
});
