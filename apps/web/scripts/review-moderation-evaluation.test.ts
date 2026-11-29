import { expect, it, mock } from "bun:test";
import { Schema } from "effect";
import { runWithFetch, stubFetch, type FetchStub } from "@/test/http";
import { runEvaluationCli } from "./evaluate-review-moderation";
import { syntheticModerationCases } from "./review-moderation-evaluation-fixtures";
import {
  classifyWithGroq,
  EVALUATION_TIMEOUT_MS,
  evaluateSyntheticCases,
  GROQ_ENDPOINT,
  GROQ_MODEL,
  localChecks,
  makeEvaluationRecord,
  summarizeEvaluation,
  type ModelClassification,
} from "./review-moderation-evaluation";

function classify(
  input: Parameters<typeof classifyWithGroq>[0],
  apiKey: string,
  stub: FetchStub,
  timeoutMs = EVALUATION_TIMEOUT_MS,
) {
  return runWithFetch(classifyWithGroq(input, apiKey, { timeoutMs }), stub);
}

const GroqRequestMessages = Schema.Struct({
  messages: Schema.Array(Schema.Struct({ content: Schema.String })),
});
const GroqUserContent = Schema.fromJsonString(
  Schema.Struct({ chosen_display_name: Schema.NullOr(Schema.String) }),
);

function providerResponse(envelope: unknown) {
  return new Response(JSON.stringify(envelope), { status: 200 });
}

function groqResponse(content: unknown) {
  return providerResponse({ choices: [{ message: { content: JSON.stringify(content) } }] });
}

it("keeps synthetic held-out cases across languages and moderation edge cases", () => {
  expect(new Set(syntheticModerationCases.map((testCase) => testCase.language))).toEqual(
    new Set(["id", "en", "mixed"]),
  );
  const focus = syntheticModerationCases.flatMap((testCase) => testCase.focus);
  for (const expectedFocus of [
    "wordless-personal-attack",
    "typo",
    "abbreviation",
    "academic-literal-use",
    "reported-speech",
    "ordinary-criticism",
  ]) {
    expect(focus).toContain(expectedFocus);
  }
  expect(syntheticModerationCases.some((testCase) => testCase.chosenName === null)).toBe(true);
  expect(syntheticModerationCases.every((testCase) => testCase.id.length > 0)).toBe(true);
});

it("keeps typo and abbreviation matching narrow and reports each local matcher separately", () => {
  expect(localChecks("Dosen ini goblokk banget.")).toMatchObject({ typo: true, combined: true });
  expect(localChecks("Pak itu gblk.")).toMatchObject({ abbreviation: true, combined: true });
  expect(localChecks("Sistem ini berjalan dengan baik.")).toEqual({
    dictionary: false,
    typo: false,
    abbreviation: false,
    combined: false,
  });
  expect(localChecks("gblki bukan kata yang dicocokkan").abbreviation).toBe(false);
});

it("sends both fields separately in one strict JSON-schema Groq request", async () => {
  let calls = 0;
  const result = await classify(
    { body: "Kamu pengajar yang payah.", displayName: "DosenBobrok" },
    "fake-test-key",
    async (sent) => {
      calls += 1;
      expect(sent.url).toBe(GROQ_ENDPOINT);
      expect(sent.method).toBe("POST");
      expect(sent.headers.get("authorization")).toBe("Bearer fake-test-key");
      expect(await sent.json()).toMatchObject({
        model: GROQ_MODEL,
        response_format: {
          json_schema: {
            strict: true,
            schema: { required: ["review", "chosen_name"], additionalProperties: false },
          },
        },
        messages: [
          { role: "system" },
          {
            role: "user",
            content: JSON.stringify({
              review: "Kamu pengajar yang payah.",
              chosen_display_name: "DosenBobrok",
            }),
          },
        ],
      });
      return groqResponse({ review: "flag", chosen_name: "flag" });
    },
  );

  expect(calls).toBe(1);
  expect(result).toEqual({
    status: "ok",
    reviewDecision: "flag",
    chosenNameDecision: "flag",
  });
});

it("accepts uncertainty as a model decision and null for an absent chosen name", async () => {
  const result = await classify(
    { body: "Review with an ambiguous quotation." },
    "fake-test-key",
    async () => groqResponse({ review: "uncertain", chosen_name: null }),
  );
  expect(result).toEqual({
    status: "ok",
    reviewDecision: "uncertain",
    chosenNameDecision: null,
  });
});

it("distinguishes request errors from invalid model output without exposing provider content", async () => {
  const failedHttp = await classify(
    { body: "A synthetic review" },
    "fake-test-key",
    async () => new Response("private provider detail", { status: 429 }),
  );
  expect(failedHttp).toEqual({
    status: "request_error",
    reviewDecision: null,
    chosenNameDecision: null,
    errorCode: "http_429",
  });

  const invalidJson = await classify(
    { body: "A synthetic review" },
    "fake-test-key",
    async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: "not json" } }] }), {
        status: 200,
      }),
  );
  expect(invalidJson).toEqual({
    status: "validation_error",
    reviewDecision: null,
    chosenNameDecision: null,
    errorCode: "invalid_model_json",
  });

  const stub = mock(async () => groqResponse({ review: "clear", chosen_name: null }));
  const missingKey = await classify({ body: "A synthetic review" }, "", stub);
  expect(missingKey.status).toBe("request_error");
  expect(missingKey.errorCode).toBe("missing_api_key");
  expect(stub).not.toHaveBeenCalled();

  const failedRequest = await classify(
    { body: "A synthetic review" },
    "fake-test-key",
    async () => {
      throw new Error("network unavailable");
    },
  );
  expect(failedRequest.errorCode).toBe("fetch_failed");

  const invalidEnvelope = await classify(
    { body: "A synthetic review" },
    "fake-test-key",
    async () => new Response("not json", { status: 200 }),
  );
  expect(invalidEnvelope.errorCode).toBe("invalid_provider_json");
});

it("rejects non-decisions and inconsistent absent-name output", async () => {
  const invalidDecision = await classify(
    { body: "A synthetic review" },
    "fake-test-key",
    async () => groqResponse({ review: "maybe", chosen_name: null }),
  );
  expect(invalidDecision.status).toBe("validation_error");
  expect(invalidDecision.errorCode).toBe("invalid_decision");

  const unexpectedName = await classify({ body: "A synthetic review" }, "fake-test-key", async () =>
    groqResponse({ review: "clear", chosen_name: "flag" }),
  );
  expect(unexpectedName.status).toBe("validation_error");
  expect(unexpectedName.errorCode).toBe("name_presence_mismatch");
});

it("runs local synthetic evaluation without a provider request", async () => {
  let calls = 0;
  const records = await evaluateSyntheticCases(syntheticModerationCases, {
    apiKey: "fake-test-key",
    fetch: stubFetch(async () => {
      calls += 1;
      return groqResponse({ review: "clear", chosen_name: null });
    }),
  });
  expect(calls).toBe(0);
  expect(records).toHaveLength(syntheticModerationCases.length);
  expect(records.every((record) => record.modelStatus === "not_run")).toBe(true);
  const summary = summarizeEvaluation(records);
  expect(summary.review.model.notRun).toBe(syntheticModerationCases.length);
  expect(summary.chosenName.model.total).toBe(
    syntheticModerationCases.filter((testCase) => testCase.chosenName).length,
  );
});

it("reports field-level uncertainty separately from request and validation failures", () => {
  const uncertain: ModelClassification = {
    status: "ok",
    reviewDecision: "uncertain",
    chosenNameDecision: "clear",
  };
  const failed: ModelClassification = {
    status: "request_error",
    reviewDecision: null,
    chosenNameDecision: null,
    errorCode: "http_503",
  };
  const records = [
    makeEvaluationRecord(syntheticModerationCases[0]!, uncertain),
    makeEvaluationRecord(syntheticModerationCases[1]!, failed),
    makeEvaluationRecord(syntheticModerationCases[2]!, {
      status: "validation_error",
      reviewDecision: null,
      chosenNameDecision: null,
      errorCode: "invalid_decision",
    }),
  ];
  const summary = summarizeEvaluation(records);
  expect(summary.review.model).toMatchObject({
    uncertain: 1,
    requestErrors: 1,
    validationErrors: 1,
  });
  expect(summary.chosenName.model).toMatchObject({
    requestErrors: 1,
    validationErrors: 1,
  });
});

it("validates malformed provider envelopes and continues with later fixtures", async () => {
  const malformedEnvelopes: [unknown, string][] = [
    [null, "provider_envelope_not_object"],
    [{ choices: "not-an-array" }, "invalid_provider_choices"],
    [{ choices: [] }, "invalid_provider_choices"],
    [{ choices: [null] }, "invalid_provider_choice"],
    [{ choices: [{ message: "unexpected" }] }, "invalid_provider_message"],
    [{ choices: [{ message: {} }] }, "missing_provider_content"],
    [{ choices: [{ message: { content: null } }] }, "invalid_model_content_type"],
  ];

  for (const [envelope, errorCode] of malformedEnvelopes) {
    const result = await classify({ body: "A synthetic review" }, "fake-test-key", async () =>
      providerResponse(envelope),
    );
    expect(result.status).toBe("validation_error");
    expect(result.errorCode).toBe(errorCode);
  }

  let calls = 0;
  const records = await evaluateSyntheticCases(syntheticModerationCases.slice(0, 2), {
    runLiveGroq: true,
    apiKey: "fake-test-key",
    fetch: stubFetch(async () => {
      calls += 1;
      if (calls === 1) {
        return providerResponse({ choices: [{ message: "unexpected" }] });
      }
      return groqResponse({ review: "clear", chosen_name: "clear" });
    }),
  });
  expect(calls).toBe(2);
  expect(records[0]?.modelStatus).toBe("validation_error");
  expect(records[0]?.errorCode).toBe("invalid_provider_message");
  expect(records[1]?.modelStatus).toBe("ok");

  const timedOut = await classify(
    { body: "A synthetic review" },
    "fake-test-key",
    (request) =>
      new Promise<Response>((_resolve, reject) => {
        request.signal.addEventListener("abort", () => reject(new Error("aborted")));
      }),
    10,
  );
  expect(timedOut).toEqual({
    status: "request_error",
    reviewDecision: null,
    chosenNameDecision: null,
    errorCode: "timeout",
  });
});

it("computes accuracy, precision, and recall across evaluated records", () => {
  const records = [
    makeEvaluationRecord(syntheticModerationCases[0]!, {
      status: "ok",
      reviewDecision: "flag",
      chosenNameDecision: "clear",
    }),
    makeEvaluationRecord(syntheticModerationCases[1]!, {
      status: "ok",
      reviewDecision: "clear",
      chosenNameDecision: "flag",
    }),
    makeEvaluationRecord(syntheticModerationCases[5]!, {
      status: "ok",
      reviewDecision: "clear",
      chosenNameDecision: "clear",
    }),
  ];
  const summary = summarizeEvaluation(records);
  expect(summary.review.model).toMatchObject({
    evaluated: 3,
    truePositive: 1,
    falsePositive: 0,
    falseNegative: 1,
    trueNegative: 1,
    accuracy: 2 / 3,
    precision: 1,
    recall: 0.5,
  });
  expect(summary.chosenName.model).toMatchObject({
    evaluated: 3,
    truePositive: 0,
    falsePositive: 1,
    falseNegative: 0,
    trueNegative: 2,
    accuracy: 2 / 3,
    precision: 0,
    recall: null,
  });
});

it("keeps CLI offline unless --live is passed even when GROQ_API_KEY is set", async () => {
  let calls = 0;
  let stdoutText = "";
  let stderrText = "";

  const offlineCode = await runEvaluationCli([], {
    apiKey: "should-be-ignored-without-live",
    fetch: stubFetch(async () => {
      calls += 1;
      return groqResponse({ review: "clear", chosen_name: null });
    }),
    stdout: (text) => {
      stdoutText += text;
    },
    stderr: (text) => {
      stderrText += text;
    },
  });

  expect(offlineCode).toBe(0);
  expect(calls).toBe(0);
  expect(stderrText).toBe("");
  const offlineReport = JSON.parse(stdoutText) as {
    mode: string;
    cases: { modelStatus: string }[];
  };
  expect(offlineReport.mode).toBe("synthetic_local_only");
  expect(offlineReport.cases.every((c) => c.modelStatus === "not_run")).toBe(true);

  let liveMissingKeyStderr = "";
  const missingKeyCode = await runEvaluationCli(["--live"], {
    apiKey: "   ",
    stderr: (text) => {
      liveMissingKeyStderr += text;
    },
  });
  expect(missingKeyCode).toBe(2);
  expect(liveMissingKeyStderr).toContain("GROQ_API_KEY is unset");

  let liveStdout = "";
  const liveCode = await runEvaluationCli(["--live"], {
    apiKey: "fake-live-key",
    fetch: stubFetch(async (request) => {
      const { messages } = Schema.decodeUnknownSync(GroqRequestMessages)(await request.json());
      const { chosen_display_name } = Schema.decodeUnknownSync(GroqUserContent)(
        messages[1]?.content,
      );
      return groqResponse({
        review: "clear",
        chosen_name: chosen_display_name === null ? null : "clear",
      });
    }),
    stdout: (text) => {
      liveStdout += text;
    },
  });
  expect(liveCode).toBe(0);
  const liveReport = JSON.parse(liveStdout) as { mode: string };
  expect(liveReport.mode).toBe("synthetic_with_groq");
});
