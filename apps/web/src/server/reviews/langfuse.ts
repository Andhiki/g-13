import { Context, Effect, Layer } from "effect";
import { HttpClient, HttpClientRequest } from "effect/http";
import type { ModelClassification, ReviewContextualResult } from "./contextual";
import type {
  ReviewScreeningInput,
  ReviewScreeningOutcome,
  ReviewScreeningResult,
} from "./screening";

const LANGFUSE_TIMEOUT_MS = 5000;
const MAX_TRACE_TEXT_CHARS = 4000;

export type LangfuseEnvironment = "production" | "staging" | "development";

export type LangfuseConfig = {
  publicKey: string;
  secretKey: string;
  baseUrl: string;
  environment: LangfuseEnvironment;
};

export type ModerationOutcomeTag = "blocked" | "flagged" | "clear" | "error";

export type OmniResultDetail = {
  flagged?: boolean;
  categories: Record<string, boolean>;
  category_scores?: Record<string, number>;
};

export type OmniModerationObservation = {
  model: string;
  input: { model: string; input: string[] };
  output: { results: OmniResultDetail[] } | { raw: string } | null;
  verdict: ReviewScreeningResult;
  startedAtMs: number;
  endedAtMs: number;
  latencyMs: number;
  httpStatus?: number;
  error?: string;
};

export type TokenUsageDetails = {
  input?: number;
  output?: number;
  total?: number;
};

export type QwenModerationObservation = {
  model: string;
  modelParameters: {
    temperature: number;
    max_completion_tokens: number;
    response_format: string;
  };
  input: { role: string; content: string }[];
  output: unknown;
  usageDetails?: TokenUsageDetails;
  classification: ModelClassification;
  verdict: ReviewContextualResult;
  startedAtMs: number;
  endedAtMs: number;
  latencyMs: number;
  httpStatus?: number;
  error?: string;
};

export type ModerationTraceRecord = {
  route: string;
  pipeline: string;
  input: ReviewScreeningInput;
  startedAtMs: number;
  endedAtMs: number;
  screening: ReviewScreeningOutcome;
  contextual: ReviewContextualResult | "skipped";
  status: "pending" | "published";
  omni?: OmniModerationObservation;
  qwen?: QwenModerationObservation;
  error?: string;
};

type OtlpAttributeValue =
  | { stringValue: string }
  | { intValue: string }
  | { boolValue: boolean }
  | { arrayValue: { values: { stringValue: string }[] } };

export type OtlpAttribute = {
  key: string;
  value: OtlpAttributeValue;
};

type OtlpSpan = {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  kind: number;
  startTimeUnixNano: string;
  endTimeUnixNano: string;
  attributes: OtlpAttribute[];
  status: { code: number; message?: string };
};

export type OtlpExportTraceServiceRequest = {
  resourceSpans: [
    {
      resource: { attributes: OtlpAttribute[] };
      scopeSpans: [
        {
          scope: { name: string };
          spans: OtlpSpan[];
        },
      ];
    },
  ];
};

const REDACTION_RULES: readonly (readonly [RegExp, string])[] = [
  [
    /\b(authorization|cookie|set-cookie|x-api-key|cf-connecting-ip|x-forwarded-for|x-real-ip)\s*[:=]\s*[^\r\n]+/gi,
    "$1: [REDACTED]",
  ],
  [/\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, "[REDACTED_AUTH]"],
  [
    /\bBasic\s+(?=[A-Za-z0-9+/=]*(?:[0-9+/=]|[a-z][A-Z]|[A-Z]{2}))[A-Za-z0-9+/]{8,}={0,2}/g,
    "[REDACTED_AUTH]",
  ],
  [/(?<![A-Za-z0-9-])(?:sk|pk)-lf-[A-Za-z0-9_-]{4,}(?![A-Za-z0-9-])/g, "[REDACTED_KEY]"],
  [/(?<![A-Za-z0-9-])sk-proj-[A-Za-z0-9_-]{8,}(?![A-Za-z0-9-])/g, "[REDACTED_KEY]"],
  [/(?<![A-Za-z0-9-])sk-[A-Za-z0-9_-]{16,}(?![A-Za-z0-9-])/g, "[REDACTED_KEY]"],
  [/(?<![A-Za-z0-9])gsk_[A-Za-z0-9_-]{16,}(?![A-Za-z0-9-])/g, "[REDACTED_KEY]"],
  [/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/gi, "[REDACTED_EMAIL]"],
  [
    /(?<![\p{L}\p{N}])(?:0|\+?62)[ .-]*[2-9](?:[ .()-]*\d){7,11}(?![ .()-]*\d)/gu,
    "[REDACTED_PHONE]",
  ],
  [/(?<![\p{L}\p{N}])\+[1-9](?:[ .-]*\d){7,14}(?![ .()-]*\d)/gu, "[REDACTED_PHONE]"],
  [
    /(?<![\p{L}\p{N}:])(?:(?:[0-9a-f]{1,4}:){7}[0-9a-f]{1,4}|(?:[0-9a-f]{1,4}:){1,7}:(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){0,5})?|:(?::[0-9a-f]{1,4}){1,7}|::(?:[0-9a-f]{1,4}:){0,5}(?:\d{1,3}\.){3}\d{1,3}|(?:[0-9a-f]{1,4}:){1,6}:(?:\d{1,3}\.){3}\d{1,3})(?![\p{L}\p{N}:])/giu,
    "[REDACTED_IP]",
  ],
  [
    /(?<![\d.])(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?![\d.])/g,
    "[REDACTED_IP]",
  ],
];

/** Maps the Vite/Cloudflare build mode to a valid Langfuse environment name. */
export function resolveLangfuseEnvironment(mode: string | undefined): LangfuseEnvironment {
  if (mode === "production" || mode === "staging") return mode;
  return "development";
}

/** Resolves Langfuse config when both keys and base URL are present; otherwise returns undefined. */
export function resolveLangfuseConfig(
  env: {
    LANGFUSE_PUBLIC_KEY: string;
    LANGFUSE_SECRET_KEY: string;
    LANGFUSE_BASE_URL: string;
  },
  mode: string | undefined,
): LangfuseConfig | undefined {
  const publicKey = env.LANGFUSE_PUBLIC_KEY.trim();
  const secretKey = env.LANGFUSE_SECRET_KEY.trim();
  const baseUrl = env.LANGFUSE_BASE_URL.trim().replace(/\/+$/, "");
  if (!publicKey || !secretKey || !baseUrl) return undefined;
  return { publicKey, secretKey, baseUrl, environment: resolveLangfuseEnvironment(mode) };
}

/** Maps a moderation run to the single outcome tag used on Langfuse traces. */
export function moderationOutcomeTag(
  trace: Pick<ModerationTraceRecord, "screening" | "contextual" | "error">,
): ModerationOutcomeTag {
  if (trace.error || trace.screening === "unscorable" || trace.contextual === "unscorable") {
    return "error";
  }
  if (trace.screening === "contact-details") return "blocked";
  if (
    trace.screening === "moderation" ||
    trace.screening === "profanity" ||
    trace.contextual === "contextual"
  ) {
    return "flagged";
  }
  return "clear";
}

/** Bounds raw response or error payloads so traces stay compact under Worker limits. */
export function truncateTraceText(text: string, maxChars = MAX_TRACE_TEXT_CHARS): string {
  return text.length <= maxChars ? text : `${text.slice(0, maxChars)}…[truncated]`;
}

/** Scrubs sensitive headers, auth tokens, API keys, emails, phones, and IPs from trace text. */
export function redactSensitiveText(text: string): string {
  return REDACTION_RULES.reduce(
    (value, [pattern, replacement]) => value.replaceAll(pattern, replacement),
    text,
  );
}

/** A value with its strings redacted, in the shapes `JSON.stringify` serializes. */
type RedactedValue =
  | string
  | number
  | boolean
  | bigint
  | null
  | undefined
  | RedactedValue[]
  | { [key: string]: RedactedValue };

/** Recursively redacts strings inside arrays and plain objects before OTLP serialization. */
function redactSensitiveValue(value: unknown, seen = new WeakSet<object>()): RedactedValue {
  if (typeof value === "string") return redactSensitiveText(value);
  if (
    value === null ||
    typeof value === "number" ||
    typeof value === "boolean" ||
    typeof value === "bigint"
  ) {
    return value;
  }
  // JSON.stringify skips functions and symbols the same way it skips undefined.
  if (typeof value !== "object") return undefined;
  if (seen.has(value)) return "[Circular]";
  seen.add(value);
  if (Array.isArray(value)) return value.map((item) => redactSensitiveValue(item, seen));
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [key, redactSensitiveValue(entry, seen)]),
  );
}

function redactJson(value: unknown): string {
  return JSON.stringify(redactSensitiveValue(value));
}

function stringAttr(key: string, value: string): OtlpAttribute {
  return { key, value: { stringValue: value } };
}

function intAttr(key: string, value: number): OtlpAttribute {
  return { key, value: { intValue: String(Math.trunc(value)) } };
}

function tagsAttr(tags: string[]): OtlpAttribute {
  return {
    key: "langfuse.trace.tags",
    value: { arrayValue: { values: tags.map((tag) => ({ stringValue: tag })) } },
  };
}

function randomNonZeroHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  if (bytes.every((byte) => byte === 0)) bytes[byteLength - 1] = 1;
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function msToUnixNano(ms: number): string {
  const safeMs = Number.isFinite(ms) ? Math.max(0, Math.trunc(ms)) : 0;
  return String(BigInt(safeMs) * 1_000_000n);
}

type SpanContext = {
  environment: LangfuseEnvironment;
  outcomeTag: ModerationOutcomeTag;
  traceId: string;
};

function buildOtlpSpan(
  context: SpanContext,
  options: {
    spanId: string;
    parentSpanId?: string;
    name: string;
    kind: number;
    observationType: "span" | "generation";
    startedAtMs: number;
    endedAtMs: number;
    error?: string;
    attributes: OtlpAttribute[];
  },
): OtlpSpan {
  const startMs = Math.max(0, Math.trunc(options.startedAtMs));
  const endMs = Math.max(startMs, Math.trunc(options.endedAtMs));
  const errorMessage = options.error ? redactSensitiveText(options.error) : undefined;
  return {
    traceId: context.traceId,
    spanId: options.spanId,
    ...(options.parentSpanId ? { parentSpanId: options.parentSpanId } : null),
    name: options.name,
    kind: options.kind,
    startTimeUnixNano: msToUnixNano(startMs),
    endTimeUnixNano: msToUnixNano(endMs),
    attributes: [
      stringAttr("langfuse.observation.type", options.observationType),
      stringAttr("langfuse.environment", context.environment),
      tagsAttr([context.outcomeTag]),
      ...options.attributes,
      stringAttr("langfuse.observation.level", errorMessage ? "ERROR" : "DEFAULT"),
      ...(errorMessage ? [stringAttr("langfuse.observation.status_message", errorMessage)] : []),
    ],
    status: errorMessage ? { code: 2, message: errorMessage } : { code: 1 },
  };
}

function buildGenerationSpan(
  context: SpanContext,
  parentSpanId: string,
  name: string,
  observation: {
    model: string;
    input: unknown;
    output: unknown;
    verdict: string;
    startedAtMs: number;
    endedAtMs: number;
    latencyMs: number;
    httpStatus?: number;
    error?: string;
  },
  extra: {
    modelParameters?: unknown;
    usageDetails?: TokenUsageDetails;
    metadata?: OtlpAttribute[];
  } = {},
): OtlpSpan {
  const hasUsage = extra.usageDetails && Object.keys(extra.usageDetails).length > 0;
  return buildOtlpSpan(context, {
    spanId: randomNonZeroHex(8),
    parentSpanId,
    name,
    kind: 3,
    observationType: "generation",
    startedAtMs: observation.startedAtMs,
    endedAtMs: observation.endedAtMs,
    error: observation.error,
    attributes: [
      stringAttr("langfuse.observation.model.name", observation.model),
      stringAttr("gen_ai.request.model", observation.model),
      ...(extra.modelParameters
        ? [
            stringAttr(
              "langfuse.observation.model.parameters",
              JSON.stringify(extra.modelParameters),
            ),
          ]
        : []),
      stringAttr("langfuse.observation.input", redactJson(observation.input)),
      stringAttr(
        "langfuse.observation.output",
        redactJson(observation.output ?? (observation.error ? { error: observation.error } : null)),
      ),
      ...(hasUsage
        ? [stringAttr("langfuse.observation.usage_details", JSON.stringify(extra.usageDetails))]
        : []),
      stringAttr("langfuse.observation.metadata.verdict", observation.verdict),
      ...(extra.metadata ?? []),
      intAttr("langfuse.observation.metadata.latency_ms", Math.max(0, observation.latencyMs)),
      ...(observation.httpStatus !== undefined
        ? [intAttr("langfuse.observation.metadata.http_status", observation.httpStatus)]
        : []),
    ],
  });
}

/** Builds an OTLP v1/traces JSON payload compatible with Langfuse ingestion v4. */
export function buildOtlpTracePayload(
  trace: ModerationTraceRecord,
  environment: LangfuseEnvironment,
): OtlpExportTraceServiceRequest {
  const context: SpanContext = {
    environment,
    outcomeTag: moderationOutcomeTag(trace),
    traceId: randomNonZeroHex(16),
  };
  const rootSpanId = randomNonZeroHex(8);
  const startMs = Math.max(0, Math.trunc(trace.startedAtMs));
  const endMs = Math.max(startMs, Math.trunc(trace.endedAtMs));

  const spans: OtlpSpan[] = [
    buildOtlpSpan(context, {
      spanId: rootSpanId,
      name: trace.pipeline,
      kind: 1,
      observationType: "span",
      startedAtMs: startMs,
      endedAtMs: endMs,
      error:
        context.outcomeTag === "error"
          ? (trace.error ?? trace.qwen?.error ?? trace.omni?.error ?? "moderation_error")
          : undefined,
      attributes: [
        stringAttr("langfuse.trace.name", trace.pipeline),
        stringAttr(
          "langfuse.observation.input",
          redactJson({
            body: trace.input.body,
            ...(trace.input.displayName ? { displayName: trace.input.displayName } : null),
          }),
        ),
        stringAttr(
          "langfuse.observation.output",
          redactJson({
            outcome: context.outcomeTag,
            screening: trace.screening,
            contextual: trace.contextual,
            status: trace.status,
          }),
        ),
        stringAttr("langfuse.observation.metadata.route", trace.route),
        stringAttr("langfuse.observation.metadata.pipeline", trace.pipeline),
        stringAttr("langfuse.observation.metadata.screening", trace.screening),
        stringAttr("langfuse.observation.metadata.contextual", trace.contextual),
        stringAttr("langfuse.observation.metadata.status", trace.status),
        intAttr("langfuse.observation.metadata.latency_ms", endMs - startMs),
      ],
    }),
    ...(trace.omni
      ? [buildGenerationSpan(context, rootSpanId, "omni-moderation", trace.omni)]
      : []),
    ...(trace.qwen
      ? [
          buildGenerationSpan(context, rootSpanId, "qwen", trace.qwen, {
            modelParameters: trace.qwen.modelParameters,
            usageDetails: trace.qwen.usageDetails,
            metadata: [
              stringAttr(
                "langfuse.observation.metadata.model_status",
                trace.qwen.classification.status,
              ),
            ],
          }),
        ]
      : []),
  ];

  return {
    resourceSpans: [
      {
        resource: {
          attributes: [
            stringAttr("service.name", "g-13-web"),
            stringAttr("deployment.environment.name", environment),
          ],
        },
        scopeSpans: [
          {
            scope: { name: "g-13-moderation" },
            spans,
          },
        ],
      },
    ],
  };
}

function basicAuthHeader(publicKey: string, secretKey: string): string {
  const bytes = new TextEncoder().encode(`${publicKey}:${secretKey}`);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `Basic ${btoa(binary)}`;
}

function postLangfuseOtlp(
  client: HttpClient.HttpClient,
  config: LangfuseConfig,
  payload: OtlpExportTraceServiceRequest,
): Effect.Effect<void> {
  const request = HttpClientRequest.post(`${config.baseUrl}/api/public/otel/v1/traces`).pipe(
    HttpClientRequest.setHeader(
      "authorization",
      basicAuthHeader(config.publicKey, config.secretKey),
    ),
    HttpClientRequest.setHeader("x-langfuse-ingestion-version", "4"),
    HttpClientRequest.bodyJsonUnsafe(payload),
  );
  return client.execute(request).pipe(
    Effect.flatMap((response) =>
      response.status >= 200 && response.status < 300
        ? Effect.void
        : Effect.logDebug(`Langfuse trace export rejected: http_${response.status}`),
    ),
    Effect.timeout(LANGFUSE_TIMEOUT_MS),
    Effect.catchCause((cause) => Effect.logDebug("Langfuse trace export failed", cause)),
  );
}

function createModerationRecorder(
  client: HttpClient.HttpClient,
  config: () => LangfuseConfig | undefined,
  schedule: (promise: Promise<unknown>) => void,
) {
  return (trace: ModerationTraceRecord) =>
    Effect.gen(function* () {
      // Runs the export with the request's services (tracer, logger), not the default runtime.
      const services = yield* Effect.context<never>();
      try {
        const resolved = config();
        if (!resolved) return;
        const payload = buildOtlpTracePayload(trace, resolved.environment);
        const promise = Effect.runPromiseWith(services)(
          postLangfuseOtlp(client, resolved, payload),
        ).catch(() => {});
        schedule(promise);
      } catch {
        // Fail open: tracing errors never affect moderation or submissions.
      }
    });
}

/** Asynchronous, fail-open Langfuse tracing for lecturer review moderation. */
export class ModerationTracing extends Context.Service<
  ModerationTracing,
  { record(trace: ModerationTraceRecord): Effect.Effect<void> }
>()("g13/reviews/ModerationTracing") {
  /** No-op tracer used in E2E builds and unit tests without tracing assertions. */
  static readonly noopLayer = Layer.succeed(
    ModerationTracing,
    ModerationTracing.of({ record: () => Effect.void }),
  );

  /** Emits OTLP v4 traces via `schedule` (e.g. `waitUntil`). Needs `HttpClient`. */
  static readonly layer = (
    config: () => LangfuseConfig | undefined,
    schedule: (promise: Promise<unknown>) => void,
  ) =>
    Layer.effect(
      ModerationTracing,
      Effect.map(HttpClient.HttpClient, (client) =>
        ModerationTracing.of({
          record: createModerationRecorder(client, config, schedule),
        }),
      ),
    );
}
