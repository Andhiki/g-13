import { expect, it, mock } from "bun:test";
import { Effect } from "effect";
import { runWithFetch } from "@/test/http";
import type { FetchStub } from "@/test/http";
import { GROQ_ENDPOINT, GROQ_MODEL, ReviewContextualScreening } from "./contextual";
import type { ReviewScreeningInput } from "./screening";

/** Screens with the live Groq client, answering its requests with `stub`. */
function screen(input: ReviewScreeningInput, stub: FetchStub, apiKey = "fake-test-key") {
  return runWithFetch(
    Effect.gen(function* () {
      return yield* (yield* ReviewContextualScreening).screen(input);
    }).pipe(Effect.provide(ReviewContextualScreening.layer(() => apiKey))),
    stub,
  );
}

function groqResponse(content: unknown) {
  return new Response(
    JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }),
    { status: 200 },
  );
}

it("sends the review and chosen name as separate fields in one strict-JSON request", async () => {
  let calls = 0;
  const result = await screen(
    { body: "Kritik biasa tentang cara mengajar.", displayName: "Mahasiswa" },
    async (request) => {
      calls += 1;
      expect(request.url).toBe(GROQ_ENDPOINT);
      expect(request.method).toBe("POST");
      expect(request.headers.get("authorization")).toBe("Bearer fake-test-key");
      expect(await request.json()).toMatchObject({
        model: GROQ_MODEL,
        response_format: { json_schema: { strict: true } },
        messages: [
          { role: "system" },
          {
            role: "user",
            content: JSON.stringify({
              review: "Kritik biasa tentang cara mengajar.",
              chosen_display_name: "Mahasiswa",
            }),
          },
        ],
      });
      return groqResponse({ review: "clear", chosen_name: "clear" });
    },
  );

  expect(result).toBe("clear");
  expect(calls).toBe(1);
});

it("sends a null chosen name for anonymous reviews", async () => {
  const bodies: unknown[] = [];
  const result = await screen({ body: "Materi kuliah jelas." }, async (request) => {
    bodies.push(await request.json());
    return groqResponse({ review: "clear", chosen_name: null });
  });

  expect(result).toBe("clear");
  expect(bodies[0]).toMatchObject({
    messages: [
      {},
      { content: JSON.stringify({ review: "Materi kuliah jelas.", chosen_display_name: null }) },
    ],
  });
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
    const result = await screen({ body: "A review.", displayName: "A name" }, async () =>
      groqResponse(content),
    );
    expect(result).toBe(expected);
  }
});

it("does not call Groq without an API key", async () => {
  const stub = mock(async () => groqResponse({ review: "clear", chosen_name: null }));
  expect(await screen({ body: "A review." }, stub, "")).toBe("unscorable");
  expect(stub).not.toHaveBeenCalled();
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
])("fails closed to unscorable for %s", async (_label, stub) => {
  expect(await screen({ body: "A review." }, stub)).toBe("unscorable");
});

it("fails closed when the request throws", async () => {
  expect(
    await screen({ body: "A review." }, async () => {
      throw new Error("network unavailable");
    }),
  ).toBe("unscorable");
});
