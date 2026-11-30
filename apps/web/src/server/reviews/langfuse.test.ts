import { expect, it } from "bun:test";
import { Effect } from "effect";
import { runWithFetch, type FetchStub } from "@/test/http";
import {
  classifyWithGroqDetailed,
  GROQ_ENDPOINT,
  GROQ_MODEL,
  GROQ_MODEL_PARAMETERS,
} from "./contextual";
import {
  buildOtlpTracePayload,
  moderationOutcomeTag,
  ModerationTracing,
  redactSensitiveText,
  resolveLangfuseConfig,
  resolveLangfuseEnvironment,
  type LangfuseConfig,
  type ModerationTraceRecord,
  type OtlpAttribute,
  type OtlpExportTraceServiceRequest,
} from "./langfuse";
import { classifyWithOmniDetailed, OMNI_MODEL } from "./screening";

function attrMap(attributes: OtlpAttribute[]): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const { key, value } of attributes) {
    if ("stringValue" in value) result[key] = value.stringValue;
    else if ("intValue" in value) result[key] = value.intValue;
    else if ("boolValue" in value) result[key] = value.boolValue;
    else result[key] = value.arrayValue.values.map((entry) => entry.stringValue);
  }
  return result;
}

function sampleConfig(overrides: Partial<LangfuseConfig> = {}): LangfuseConfig {
  return {
    publicKey: "pk-lf-test-public",
    secretKey: "sk-lf-test-secret",
    baseUrl: "https://cloud.langfuse.com",
    environment: "staging",
    ...overrides,
  };
}

function sampleTrace(overrides: Partial<ModerationTraceRecord> = {}): ModerationTraceRecord {
  return {
    route: "publishLecturerReview",
    pipeline: "lecturer-review-moderation",
    input: { body: "Penjelasan materi rapi dan terstruktur.", displayName: "Mahasiswa" },
    startedAtMs: 1_700_000_000_000,
    endedAtMs: 1_700_000_000_250,
    screening: "clear",
    contextual: "clear",
    lowRating: false,
    status: "published",
    omni: {
      model: OMNI_MODEL,
      input: {
        model: OMNI_MODEL,
        input: ["Penjelasan materi rapi dan terstruktur.", "Mahasiswa"],
      },
      output: {
        results: [
          {
            flagged: false,
            categories: {
              harassment: false,
              "harassment/threatening": false,
              hate: false,
              "hate/threatening": false,
            },
            category_scores: { harassment: 0.0012, hate: 0.0003 },
          },
          {
            flagged: false,
            categories: {
              harassment: false,
              "harassment/threatening": false,
              hate: false,
              "hate/threatening": false,
            },
            category_scores: { harassment: 0.0001, hate: 0.0001 },
          },
        ],
      },
      verdict: "clear",
      startedAtMs: 1_700_000_000_010,
      endedAtMs: 1_700_000_000_110,
      latencyMs: 100,
      httpStatus: 200,
    },
    qwen: {
      model: GROQ_MODEL,
      modelParameters: GROQ_MODEL_PARAMETERS,
      input: [
        { role: "system", content: "system prompt" },
        {
          role: "user",
          content: JSON.stringify({
            review: "Penjelasan materi rapi dan terstruktur.",
            chosen_display_name: "Mahasiswa",
          }),
        },
      ],
      output: {
        rawContent: '{"review":"clear","chosen_name":"clear"}',
        parsed: { review: "clear", chosen_name: "clear" },
      },
      usageDetails: { input: 180, output: 14, total: 194 },
      classification: { status: "ok", reviewDecision: "clear", chosenNameDecision: "clear" },
      verdict: "clear",
      startedAtMs: 1_700_000_000_120,
      endedAtMs: 1_700_000_000_240,
      latencyMs: 120,
      httpStatus: 200,
    },
    ...overrides,
  };
}

function recordWithStub(
  trace: ModerationTraceRecord,
  config: LangfuseConfig | undefined,
  stub: FetchStub,
  schedule: (promise: Promise<unknown>) => void,
) {
  return runWithFetch(
    Effect.gen(function* () {
      return yield* (yield* ModerationTracing).record(trace);
    }).pipe(Effect.provide(ModerationTracing.layer(() => config, schedule))),
    stub,
  );
}

it("maps Vite build modes to Langfuse environments", () => {
  expect(resolveLangfuseEnvironment("production")).toBe("production");
  expect(resolveLangfuseEnvironment("staging")).toBe("staging");
  expect(resolveLangfuseEnvironment("development")).toBe("development");
  expect(resolveLangfuseEnvironment("local-e2e")).toBe("development");
  expect(resolveLangfuseEnvironment(undefined)).toBe("development");
});

it("disables tracing with zero scheduled work when credentials are missing or incomplete", async () => {
  expect(
    resolveLangfuseConfig(
      {
        LANGFUSE_PUBLIC_KEY: "",
        LANGFUSE_SECRET_KEY: "sk-lf-1",
        LANGFUSE_BASE_URL: "https://cloud.langfuse.com",
      },
      "staging",
    ),
  ).toBeUndefined();
  expect(
    resolveLangfuseConfig(
      {
        LANGFUSE_PUBLIC_KEY: "pk-lf-1",
        LANGFUSE_SECRET_KEY: "  ",
        LANGFUSE_BASE_URL: "https://cloud.langfuse.com",
      },
      "staging",
    ),
  ).toBeUndefined();

  const scheduled: Promise<unknown>[] = [];
  const requests: Request[] = [];
  await recordWithStub(
    sampleTrace(),
    undefined,
    async (request) => {
      requests.push(request);
      return new Response(null, { status: 200 });
    },
    (promise) => {
      scheduled.push(promise);
    },
  );

  expect(scheduled).toHaveLength(0);
  expect(requests).toHaveLength(0);
});

it("posts a valid OTLP v4 payload with Basic auth and parent/child observation spans", async () => {
  const scheduled: Promise<unknown>[] = [];
  const captured: {
    url: string;
    method: string;
    headers: Headers;
    body: OtlpExportTraceServiceRequest;
  }[] = [];

  await recordWithStub(
    sampleTrace(),
    sampleConfig({ baseUrl: "https://us.cloud.langfuse.com", environment: "production" }),
    async (request) => {
      captured.push({
        url: request.url,
        method: request.method,
        headers: request.headers,
        body: (await request.json()) as OtlpExportTraceServiceRequest,
      });
      return new Response("{}", { status: 200 });
    },
    (promise) => {
      scheduled.push(promise);
    },
  );

  expect(scheduled).toHaveLength(1);
  await Promise.all(scheduled);
  expect(captured).toHaveLength(1);

  const req = captured[0]!;
  expect(req.url).toBe("https://us.cloud.langfuse.com/api/public/otel/v1/traces");
  expect(req.method).toBe("POST");
  expect(req.headers.get("authorization")).toBe(
    `Basic ${btoa("pk-lf-test-public:sk-lf-test-secret")}`,
  );
  expect(req.headers.get("x-langfuse-ingestion-version")).toBe("4");
  expect(req.headers.get("content-type")).toContain("application/json");

  const resourceSpan = req.body.resourceSpans[0];
  expect(attrMap(resourceSpan.resource.attributes)).toEqual({
    "service.name": "g-13-web",
    "deployment.environment.name": "production",
  });

  const spans = resourceSpan.scopeSpans[0].spans;
  expect(spans).toHaveLength(3);
  const [rootSpan, omniSpan, qwenSpan] = spans as [
    (typeof spans)[number],
    (typeof spans)[number],
    (typeof spans)[number],
  ];

  expect(rootSpan.traceId).toMatch(/^[0-9a-f]{32}$/);
  expect(rootSpan.spanId).toMatch(/^[0-9a-f]{16}$/);
  expect(rootSpan.parentSpanId).toBeUndefined();
  expect(omniSpan.traceId).toBe(rootSpan.traceId);
  expect(omniSpan.parentSpanId).toBe(rootSpan.spanId);
  expect(qwenSpan.traceId).toBe(rootSpan.traceId);
  expect(qwenSpan.parentSpanId).toBe(rootSpan.spanId);
  expect(rootSpan.startTimeUnixNano).toBe("1700000000000000000");
  expect(rootSpan.endTimeUnixNano).toBe("1700000000250000000");

  const rootAttrs = attrMap(rootSpan.attributes);
  expect(rootAttrs).toMatchObject({
    "langfuse.observation.type": "span",
    "langfuse.trace.name": "lecturer-review-moderation",
    "langfuse.environment": "production",
    "langfuse.trace.tags": ["clear"],
    "langfuse.observation.metadata.route": "publishLecturerReview",
    "langfuse.observation.metadata.pipeline": "lecturer-review-moderation",
    "langfuse.observation.metadata.latency_ms": "250",
    "langfuse.observation.level": "DEFAULT",
  });

  const omniAttrs = attrMap(omniSpan.attributes);
  expect(omniAttrs).toMatchObject({
    "langfuse.observation.type": "generation",
    "langfuse.observation.model.name": OMNI_MODEL,
    "gen_ai.request.model": OMNI_MODEL,
    "langfuse.observation.metadata.http_status": "200",
    "langfuse.observation.metadata.latency_ms": "100",
    "langfuse.observation.metadata.verdict": "clear",
  });
  expect(JSON.parse(String(omniAttrs["langfuse.observation.output"]))).toMatchObject({
    results: [{ flagged: false, category_scores: { harassment: 0.0012 } }, { flagged: false }],
  });

  const qwenAttrs = attrMap(qwenSpan.attributes);
  expect(qwenAttrs).toMatchObject({
    "langfuse.observation.type": "generation",
    "langfuse.observation.model.name": GROQ_MODEL,
    "gen_ai.request.model": GROQ_MODEL,
    "langfuse.observation.metadata.http_status": "200",
    "langfuse.observation.metadata.latency_ms": "120",
    "langfuse.observation.metadata.verdict": "clear",
    "langfuse.observation.metadata.model_status": "ok",
  });
  expect(JSON.parse(String(qwenAttrs["langfuse.observation.model.parameters"]))).toEqual(
    GROQ_MODEL_PARAMETERS,
  );
  expect(JSON.parse(String(qwenAttrs["langfuse.observation.usage_details"]))).toEqual({
    input: 180,
    output: 14,
    total: 194,
  });
});

it("emits only expected child spans and outcome tags across screening branches", () => {
  const blockedPayload = buildOtlpTracePayload(
    sampleTrace({
      screening: "contact-details",
      contextual: "skipped",
      status: "pending",
      omni: undefined,
      qwen: undefined,
    }),
    "staging",
  );
  expect(blockedPayload.resourceSpans[0].scopeSpans[0].spans.map((s) => s.name)).toEqual([
    "lecturer-review-moderation",
  ]);
  expect(
    attrMap(blockedPayload.resourceSpans[0].scopeSpans[0].spans[0]!.attributes)[
      "langfuse.trace.tags"
    ],
  ).toEqual(["blocked"]);

  const flaggedPayload = buildOtlpTracePayload(
    sampleTrace({
      screening: "moderation",
      contextual: "skipped",
      status: "pending",
      qwen: undefined,
    }),
    "staging",
  );
  expect(flaggedPayload.resourceSpans[0].scopeSpans[0].spans.map((s) => s.name)).toEqual([
    "lecturer-review-moderation",
    "omni-moderation",
  ]);
  expect(
    attrMap(flaggedPayload.resourceSpans[0].scopeSpans[0].spans[0]!.attributes)[
      "langfuse.trace.tags"
    ],
  ).toEqual(["flagged"]);

  expect(moderationOutcomeTag({ screening: "profanity", contextual: "skipped" })).toBe("flagged");
  expect(moderationOutcomeTag({ screening: "clear", contextual: "contextual" })).toBe("flagged");
  expect(moderationOutcomeTag({ screening: "unscorable", contextual: "skipped" })).toBe("error");
  expect(moderationOutcomeTag({ screening: "clear", contextual: "unscorable" })).toBe("error");
  expect(moderationOutcomeTag({ screening: "clear", contextual: "skipped", lowRating: true })).toBe(
    "held",
  );
});

it("flushes asynchronously via schedule without blocking and fails open on errors", async () => {
  let resolveFetch: (() => void) | undefined;
  const fetchGate = new Promise<void>((resolve) => {
    resolveFetch = resolve;
  });
  const scheduled: Promise<unknown>[] = [];

  // Returns immediately before the deferred HTTP response finishes.
  await recordWithStub(
    sampleTrace(),
    sampleConfig(),
    async () => {
      await fetchGate;
      return new Response("upstream error", { status: 500 });
    },
    (promise) => {
      scheduled.push(promise);
    },
  );
  expect(scheduled).toHaveLength(1);
  resolveFetch?.();
  await Promise.all(scheduled);

  // Rejecting fetch never throws from record() or the scheduled flush.
  const rejectedScheduled: Promise<unknown>[] = [];
  await recordWithStub(
    sampleTrace(),
    sampleConfig(),
    async () => {
      throw new Error("network down");
    },
    (promise) => {
      rejectedScheduled.push(promise);
    },
  );
  await Promise.all(rejectedScheduled);

  // Throwing waitUntil scheduler fails open without propagating.
  await recordWithStub(
    sampleTrace(),
    sampleConfig(),
    async () => new Response("{}", { status: 200 }),
    () => {
      throw new Error("scheduler unavailable");
    },
  );
});

it("records Omni category_scores on success and ERROR level on failure", async () => {
  const okRun = await runWithFetch(
    classifyWithOmniDetailed({ body: "Helpful lecture." }, "sk-test"),
    async () =>
      new Response(
        JSON.stringify({
          model: "omni-moderation-latest",
          results: [
            {
              flagged: true,
              categories: {
                harassment: false,
                "harassment/threatening": false,
                hate: false,
                "hate/threatening": false,
                violence: true,
              },
              category_scores: { harassment: 0.02, violence: 0.91 },
            },
          ],
        }),
        { status: 200 },
      ),
  );
  expect(okRun.result).toBe("clear");
  expect(okRun.observation).toMatchObject({
    model: "omni-moderation-latest",
    httpStatus: 200,
    verdict: "clear",
    output: {
      results: [
        {
          flagged: true,
          categories: { harassment: false, violence: true },
          category_scores: { harassment: 0.02, violence: 0.91 },
        },
      ],
    },
  });

  const missingKeyRun = await runWithFetch(
    classifyWithOmniDetailed({ body: "Helpful lecture." }, ""),
    async () => new Response("{}", { status: 200 }),
  );
  expect(missingKeyRun.result).toBe("unscorable");
  expect(missingKeyRun.observation?.error).toBe("missing_api_key");

  const httpErrorRun = await runWithFetch(
    classifyWithOmniDetailed({ body: "Helpful lecture." }, "sk-test"),
    async () => new Response("rate limit", { status: 429 }),
  );
  expect(httpErrorRun.result).toBe("unscorable");
  expect(httpErrorRun.observation).toMatchObject({
    httpStatus: 429,
    error: "http_429",
    output: { raw: "rate limit" },
  });

  const errorPayload = buildOtlpTracePayload(
    sampleTrace({
      screening: "unscorable",
      contextual: "skipped",
      status: "pending",
      omni: httpErrorRun.observation,
      qwen: undefined,
    }),
    "staging",
  );
  const [rootSpan, omniSpan] = errorPayload.resourceSpans[0].scopeSpans[0].spans;
  expect(attrMap(rootSpan!.attributes)["langfuse.trace.tags"]).toEqual(["error"]);
  expect(attrMap(rootSpan!.attributes)["langfuse.observation.level"]).toBe("ERROR");
  expect(attrMap(omniSpan!.attributes)["langfuse.observation.level"]).toBe("ERROR");
  expect(attrMap(omniSpan!.attributes)["langfuse.observation.status_message"]).toBe("http_429");
  expect(omniSpan!.status).toEqual({ code: 2, message: "http_429" });
});

it("records Qwen usageDetails, timeouts, and schema errors cleanly", async () => {
  const okRun = await runWithFetch(
    classifyWithGroqDetailed({ body: "Materi jelas.", displayName: "Budi" }, "gsk-test", {
      timeoutMs: 5_000,
    }),
    async (request) => {
      expect(request.url).toBe(GROQ_ENDPOINT);
      return new Response(
        JSON.stringify({
          model: "qwen/qwen3.8-27b",
          choices: [{ message: { content: '{"review":"clear","chosen_name":"clear"}' } }],
          usage: { prompt_tokens: 150, completion_tokens: 12, total_tokens: 162 },
        }),
        { status: 200 },
      );
    },
  );
  expect(okRun.classification.status).toBe("ok");
  expect(okRun.observation).toMatchObject({
    model: "qwen/qwen3.8-27b",
    modelParameters: GROQ_MODEL_PARAMETERS,
    usageDetails: { input: 150, output: 12, total: 162 },
    httpStatus: 200,
    verdict: "clear",
  });

  const badSchemaRun = await runWithFetch(
    classifyWithGroqDetailed({ body: "Materi jelas." }, "gsk-test", { timeoutMs: 5_000 }),
    async () =>
      new Response(
        JSON.stringify({
          choices: [{ message: { content: '{"review":"maybe","chosen_name":null}' } }],
          usage: { prompt_tokens: 100, completion_tokens: 10, total_tokens: 110 },
        }),
        { status: 200 },
      ),
  );
  expect(badSchemaRun.classification.status).toBe("validation_error");
  expect(badSchemaRun.observation.error).toBe("invalid_decision");
  expect(badSchemaRun.observation.verdict).toBe("unscorable");

  const timeoutRun = await runWithFetch(
    classifyWithGroqDetailed({ body: "Materi jelas." }, "gsk-test", { timeoutMs: 5 }),
    () => new Promise<Response>(() => {}),
  );
  expect(timeoutRun.classification).toEqual({
    status: "request_error",
    reviewDecision: null,
    chosenNameDecision: null,
    errorCode: "timeout",
  });
  expect(timeoutRun.observation.error).toBe("timeout");

  const errorPayload = buildOtlpTracePayload(
    sampleTrace({
      screening: "clear",
      contextual: "unscorable",
      status: "pending",
      qwen: badSchemaRun.observation,
    }),
    "staging",
  );
  const qwenSpan = errorPayload.resourceSpans[0].scopeSpans[0].spans[2]!;
  expect(attrMap(qwenSpan.attributes)["langfuse.observation.level"]).toBe("ERROR");
  expect(attrMap(qwenSpan.attributes)["langfuse.observation.status_message"]).toBe(
    "invalid_decision",
  );
  expect(qwenSpan.status).toEqual({ code: 2, message: "invalid_decision" });
});

it("redacts sensitive headers, tokens, keys, emails, phones, and IPs while keeping academic text intact", () => {
  const dirty = [
    "authorization: Bearer secret-jwt-token-1234",
    "cookie: session=abc123; theme=dark",
    "cf-connecting-ip: 203.0.113.45",
    "Basic cGstbGYtdGVzdDpzay1sZi10ZXN0",
    "Keys pk-lf-1234abcd sk-lf-5678efgh sk-proj-abcdefghijklmnop gsk_1234567890abcdef1234",
    "Email student@ugm.ac.id phone 0812-3456-7890 or +1 415 555 0199",
    "IPs 192.0.2.10 and 2001:db8::1 and ::ffff:192.0.2.1",
    "Keep CS101 tanggal 02-11-2026 nilai 3.75 jam 17:15:23 Pak Budi, S.Kom., Basic programming Basic CS101",
  ].join("\n");

  const clean = redactSensitiveText(dirty);
  expect(clean).not.toContain("secret-jwt-token-1234");
  expect(clean).not.toContain("session=abc123");
  expect(clean).not.toContain("203.0.113.45");
  expect(clean).not.toContain("cGstbGYtdGVzdDpzay1sZi10ZXN0");
  expect(clean).not.toContain("pk-lf-1234abcd");
  expect(clean).not.toContain("sk-lf-5678efgh");
  expect(clean).not.toContain("sk-proj-abcdefghijklmnop");
  expect(clean).not.toContain("gsk_1234567890abcdef1234");
  expect(clean).not.toContain("student@ugm.ac.id");
  expect(clean).not.toContain("0812-3456-7890");
  expect(clean).not.toContain("+1 415 555 0199");
  expect(clean).not.toContain("192.0.2.10");
  expect(clean).not.toContain("2001:db8::1");
  expect(clean).not.toContain("192.0.2.1");

  expect(clean).toContain("authorization: [REDACTED]");
  expect(clean).toContain("cookie: [REDACTED]");
  expect(clean).toContain("cf-connecting-ip: [REDACTED]");
  expect(clean).toContain("[REDACTED_AUTH]");
  expect(clean).toContain("[REDACTED_KEY]");
  expect(clean).toContain("[REDACTED_EMAIL]");
  expect(clean).toContain("[REDACTED_PHONE]");
  expect(clean).toContain("[REDACTED_IP]");

  expect(clean).toContain(
    "Keep CS101 tanggal 02-11-2026 nilai 3.75 jam 17:15:23 Pak Budi, S.Kom., Basic programming Basic CS101",
  );
});

it("scrubs PII and keys from serialized OTLP trace payloads", () => {
  const payload = buildOtlpTracePayload(
    sampleTrace({
      input: {
        body: "Contact me at student@example.com or 081234567890 from 198.51.100.7",
        displayName: "Bearer my-secret-token-value",
      },
      omni: {
        model: OMNI_MODEL,
        input: { model: OMNI_MODEL, input: ["student@example.com"] },
        output: { raw: "authorization: Bearer sk-proj-abcdefghijklmnop" },
        verdict: "unscorable",
        startedAtMs: 100,
        endedAtMs: 200,
        latencyMs: 100,
        httpStatus: 500,
        error: "http_500_sk-lf-secret1234",
      },
      qwen: undefined,
    }),
    "staging",
  );
  const serialized = JSON.stringify(payload);
  expect(serialized).not.toContain("student@example.com");
  expect(serialized).not.toContain("081234567890");
  expect(serialized).not.toContain("198.51.100.7");
  expect(serialized).not.toContain("my-secret-token-value");
  expect(serialized).not.toContain("sk-proj-abcdefghijklmnop");
  expect(serialized).not.toContain("sk-lf-secret1234");
});
