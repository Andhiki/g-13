import { expect, it, mock } from "bun:test";
import { Effect, Layer } from "effect";
import { runWithFetch, type FetchStub } from "@/test/http";
import {
  classifyWithOmni,
  OmniModeration,
  screenReviewText,
  type ReviewScreeningInput,
  type ReviewScreeningResult,
} from "./screening";

/** Screens with an Omni double that answers `result`. */
function screen(
  input: ReviewScreeningInput,
  classify: () => ReviewScreeningResult = () => "clear",
) {
  return Effect.runPromise(
    screenReviewText(input).pipe(
      Effect.provide(
        Layer.succeed(OmniModeration, OmniModeration.of({ classify: () => Effect.sync(classify) })),
      ),
    ),
  );
}

/** Screens with the live Omni client, answering its requests with `stub`. */
function screenWithOmni(input: ReviewScreeningInput, stub: FetchStub) {
  return runWithFetch(
    screenReviewText(input).pipe(Effect.provide(OmniModeration.layer(() => "test-key"))),
    stub,
  );
}

function omni(apiKey: string, stub: FetchStub) {
  return runWithFetch(classifyWithOmni({ body: "A review" }, apiKey), stub);
}

const clearCategories = {
  harassment: false,
  "harassment/threatening": false,
  hate: false,
  "hate/threatening": false,
};

function moderationResponse(...categories: Record<string, unknown>[]) {
  return new Response(
    JSON.stringify({ results: categories.map((value) => ({ flagged: true, categories: value })) }),
    { status: 200 },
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

it("flags a link in the chosen display name before making a provider request", async () => {
  const stub = mock(async () => moderationResponse(clearCategories, clearCategories));
  const result = await screenWithOmni(
    { body: "The course materials were useful.", displayName: "example.com" },
    stub,
  );

  expect(result).toBe("contact-details");
  expect(stub).not.toHaveBeenCalled();
});

it("ignores unrelated Omni flags and reports only harassment or hate category flags", async () => {
  const requests: unknown[] = [];
  expect(
    await screenWithOmni({ body: "The course was difficult." }, async (request) => {
      expect(request.headers.get("authorization")).toBe("Bearer test-key");
      requests.push(await request.json());
      return moderationResponse({
        ...clearCategories,
        violence: true,
        "self-harm": true,
      });
    }),
  ).toBe("clear");
  expect(requests[0]).toEqual({
    model: "omni-moderation-latest",
    input: ["The course was difficult."],
  });

  expect(
    await screenWithOmni({ body: "A challenging class.", displayName: "Chosen Name" }, async () =>
      moderationResponse({ ...clearCategories, harassment: true }, clearCategories),
    ),
  ).toBe("moderation");

  expect(
    await screenWithOmni({ body: "Helpful course notes.", displayName: "Chosen Name" }, async () =>
      moderationResponse(clearCategories, { ...clearCategories, hate: true }),
    ),
  ).toBe("moderation");
});

it("returns unscorable for missing credentials, provider errors, and malformed responses", async () => {
  const stub = mock(async () => new Response("{}", { status: 200 }));
  expect(await omni("", stub)).toBe("unscorable");
  expect(stub).not.toHaveBeenCalled();
  expect(await omni("test-key", stub)).toBe("unscorable");
  expect(
    await omni("test-key", async () => moderationResponse(clearCategories, clearCategories)),
  ).toBe("unscorable");
  expect(await omni("test-key", async () => new Response("", { status: 503 }))).toBe("unscorable");
  expect(
    await omni(
      "test-key",
      async () =>
        new Response(JSON.stringify({ results: [{ categories: clearCategories }] }), {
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
