import { expect, it, mock } from "bun:test";
import { Effect, Layer } from "effect";
import { runWithFetch } from "@/test/http";
import type { FetchStub } from "@/test/http";
import { clearOmniCategories, omniResponse } from "./review.test-support";
import { classifyWithOmni, OmniModeration, screenReviewText } from "./screening";
import type { ReviewScreeningInput, ReviewScreeningResult } from "./screening";

/** Screens with an Omni double that answers `result`. */
function screen(
  input: ReviewScreeningInput,
  classify: () => ReviewScreeningResult = () => "clear",
) {
  return Effect.runPromise(
    screenReviewText(input).pipe(
      Effect.map((run) => run.outcome),
      Effect.provide(
        Layer.succeed(
          OmniModeration,
          OmniModeration.of({ classify: () => Effect.sync(() => ({ result: classify() })) }),
        ),
      ),
    ),
  );
}

/** Screens with the live Omni client, answering its requests with `stub`. */
function screenWithOmni(input: ReviewScreeningInput, stub: FetchStub) {
  return runWithFetch(
    screenReviewText(input).pipe(
      Effect.map((run) => run.outcome),
      Effect.provide(OmniModeration.layer(() => "test-key")),
    ),
    stub,
  );
}

function omni(apiKey: string, stub: FetchStub) {
  return runWithFetch(
    classifyWithOmni({ body: "A review" }, apiKey).pipe(Effect.map((run) => run.result)),
    stub,
  );
}

it.each([
  "https://example.edu/course",
  "www.example.edu/course",
  "example.com",
  "example.link/path",
  "office@example.edu",
  "081234567890",
  "+62 812 3456 7890",
  "62-812-3456-7890",
  "t.me/channel",
  "wa.me/channel",
  "chat.whatsapp.com/channel",
  "discord.gg/channel",
  "linktr.ee/channel",
  "s.kom.id",
  "s.kom/course",
  "https://s.kom",
])("holds a review body containing %s on its own", async (detail) => {
  const classify = mock((): ReviewScreeningResult => "clear");
  expect(await screen({ body: `Contact detail: (${detail}).` }, classify)).toBe("contact-details");
  expect(classify).not.toHaveBeenCalled();
});

it.each(["example.org", "office@example.edu", "62-812-3456-7890", "discord.gg/channel"])(
  "holds a review when the chosen display name contains %s",
  async (displayName) => {
    expect(await screen({ body: "The material was clear.", displayName })).toBe("contact-details");
  },
);

it("treats standalone S.Kom. as an academic title in review text and display names", async () => {
  expect(await screen({ body: "Pak Budi, S.Kom., menjelaskan materi dengan jelas." })).toBe(
    "clear",
  );
  expect(await screen({ body: "The material was clear.", displayName: "Budi S.Kom" })).toBe(
    "clear",
  );
  expect(await screen({ body: "Pak Budi, S.Kom., shared the notes at example.edu." })).toBe(
    "contact-details",
  );
});

it("preserves clean criticism with course codes, dates, and decimal grades", async () => {
  expect(
    await screen({ body: "Penjelasan CS101 tanggal 02-11-2026 kurang jelas. Nilai saya 3.75." }),
  ).toBe("clear");
});

it("ignores unrelated Omni flags and reports only harassment or hate category flags", async () => {
  const requests: unknown[] = [];
  expect(
    await screenWithOmni({ body: "The course was difficult." }, async (request) => {
      expect(request.headers.get("authorization")).toBe("Bearer test-key");
      requests.push(await request.json());
      return omniResponse([{ ...clearOmniCategories, violence: true, "self-harm": true }]);
    }),
  ).toBe("clear");
  expect(requests[0]).toEqual({
    model: "omni-moderation-latest",
    input: ["The course was difficult."],
  });

  expect(
    await screenWithOmni({ body: "A challenging class.", displayName: "Chosen Name" }, async () =>
      omniResponse([{ ...clearOmniCategories, harassment: true }, clearOmniCategories]),
    ),
  ).toBe("moderation");

  expect(
    await screenWithOmni({ body: "Helpful course notes.", displayName: "Chosen Name" }, async () =>
      omniResponse([clearOmniCategories, { ...clearOmniCategories, hate: true }]),
    ),
  ).toBe("moderation");
});

it("returns unscorable for missing credentials, provider errors, and malformed responses", async () => {
  const stub = mock(async () => new Response("{}", { status: 200 }));
  expect(await omni("", stub)).toBe("unscorable");
  expect(stub).not.toHaveBeenCalled();
  expect(await omni("test-key", stub)).toBe("unscorable");
  expect(
    await omni("test-key", async () => omniResponse([clearOmniCategories, clearOmniCategories])),
  ).toBe("unscorable");
  expect(await omni("test-key", async () => new Response("", { status: 503 }))).toBe("unscorable");
  expect(
    await omni(
      "test-key",
      async () =>
        new Response(JSON.stringify({ results: [{ categories: clearOmniCategories }] }), {
          status: 503,
        }),
    ),
  ).toBe("unscorable");
  expect(
    await omni("test-key", async () => {
      throw new Error();
    }),
  ).toBe("unscorable");
});

it("runs profanity screening after a clear provider result", async () => {
  expect(await screen({ body: "This lecturer is a fucking idiot." })).toBe("profanity");
});

it("returns the Omni verdict before checking profanity", async () => {
  expect(await screen({ body: "A review without profanity." }, () => "unscorable")).toBe(
    "unscorable",
  );
  expect(await screen({ body: "This lecturer is a fucking idiot." }, () => "flagged")).toBe(
    "moderation",
  );
});
