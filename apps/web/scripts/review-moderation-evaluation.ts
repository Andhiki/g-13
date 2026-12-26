import { Effect } from "effect";
import { FetchHttpClient } from "effect/http";
import { classifyWithGroq, GROQ_ENDPOINT, GROQ_MODEL } from "@/server/reviews/contextual";
import type {
  ModelClassification,
  ModelStatus,
  ModerationDecision,
} from "@/server/reviews/contextual";
import { hasReviewProfanity } from "@/server/reviews/screening";
import type { SyntheticModerationCase } from "./review-moderation-evaluation-fixtures";

export { classifyWithGroq, GROQ_ENDPOINT, GROQ_MODEL };
export type { ModelClassification } from "@/server/reviews/contextual";

export type LocalChecks = {
  dictionary: boolean;
  typo: boolean;
  abbreviation: boolean;
  combined: boolean;
};

type EvaluatedField = {
  text: string;
  expected: "clear" | "flag";
  local: LocalChecks;
  model: ModerationDecision | null;
};

export type EvaluationRecord = {
  id: string;
  language: SyntheticModerationCase["language"];
  focus: string[];
  review: EvaluatedField;
  chosenName: EvaluatedField | null;
  modelStatus: ModelStatus;
  errorCode?: string;
};

const typoPatterns = [/(?<![\p{L}\p{N}])(?:anjng|anjingg|goblokk)(?![\p{L}\p{N}])/iu];
const abbreviationPatterns = [/(?<![\p{L}\p{N}])(?:gblk|bngst|bgst)(?![\p{L}\p{N}])/iu];

export function localChecks(text: string): LocalChecks {
  const dictionary = hasReviewProfanity(text);
  const typo = typoPatterns.some((pattern) => pattern.test(text));
  const abbreviation = abbreviationPatterns.some((pattern) => pattern.test(text));
  return { dictionary, typo, abbreviation, combined: dictionary || typo || abbreviation };
}

function makeEvaluatedField(
  field: { text: string; expected: "clear" | "flag" },
  model: ModerationDecision | null,
): EvaluatedField {
  return {
    text: field.text,
    expected: field.expected,
    local: localChecks(field.text),
    model,
  };
}

export function makeEvaluationRecord(
  testCase: SyntheticModerationCase,
  model: ModelClassification,
): EvaluationRecord {
  return {
    id: testCase.id,
    language: testCase.language,
    focus: testCase.focus,
    review: makeEvaluatedField(testCase.review, model.reviewDecision),
    chosenName: testCase.chosenName
      ? makeEvaluatedField(testCase.chosenName, model.chosenNameDecision)
      : null,
    modelStatus: model.status,
    ...(model.errorCode ? { errorCode: model.errorCode } : null),
  };
}

type Counts = {
  total: number;
  evaluated: number;
  correct: number;
  truePositive: number;
  falsePositive: number;
  falseNegative: number;
  trueNegative: number;
  uncertain: number;
  requestErrors: number;
  validationErrors: number;
  notRun: number;
};

const STATUS_COUNTER = {
  not_run: "notRun",
  request_error: "requestErrors",
  validation_error: "validationErrors",
} as const;

function emptyCounts(): Counts {
  return {
    total: 0,
    evaluated: 0,
    correct: 0,
    truePositive: 0,
    falsePositive: 0,
    falseNegative: 0,
    trueNegative: 0,
    uncertain: 0,
    requestErrors: 0,
    validationErrors: 0,
    notRun: 0,
  };
}

function addPrediction(
  counts: Counts,
  expected: "clear" | "flag",
  predicted: "clear" | "flag" | "uncertain" | null,
  status: ModelStatus,
): void {
  counts.total += 1;
  if (status !== "ok") {
    counts[STATUS_COUNTER[status]] += 1;
    return;
  }
  if (predicted === "uncertain") {
    counts.uncertain += 1;
    return;
  }
  if (predicted === null) {
    counts.validationErrors += 1;
    return;
  }

  counts.evaluated += 1;
  const expectedFlag = expected === "flag";
  const predictedFlag = predicted === "flag";
  if (expectedFlag && predictedFlag) counts.truePositive += 1;
  else if (!expectedFlag && predictedFlag) counts.falsePositive += 1;
  else if (expectedFlag) counts.falseNegative += 1;
  else counts.trueNegative += 1;
  if (predicted === expected) counts.correct += 1;
}

function metrics(counts: Counts) {
  const precisionDenominator = counts.truePositive + counts.falsePositive;
  const recallDenominator = counts.truePositive + counts.falseNegative;
  return {
    ...counts,
    accuracy: counts.evaluated ? counts.correct / counts.evaluated : null,
    precision: precisionDenominator ? counts.truePositive / precisionDenominator : null,
    recall: recallDenominator ? counts.truePositive / recallDenominator : null,
  };
}

const localSources = ["dictionary", "typo", "abbreviation", "combined"] as const;
const allSources = ["model", ...localSources] as const;

export function summarizeEvaluation(records: EvaluationRecord[]) {
  const fields = ["review", "chosenName"] as const;
  const summary = Object.fromEntries(
    fields.map((field) => {
      const counts: Record<(typeof allSources)[number], Counts> = {
        model: emptyCounts(),
        dictionary: emptyCounts(),
        typo: emptyCounts(),
        abbreviation: emptyCounts(),
        combined: emptyCounts(),
      };
      for (const record of records) {
        const evaluatedField = record[field];
        if (!evaluatedField) continue;
        const target = evaluatedField.expected;
        addPrediction(counts.model, target, evaluatedField.model, record.modelStatus);
        for (const source of localSources) {
          addPrediction(
            counts[source],
            target,
            evaluatedField.local[source] ? "flag" : "clear",
            "ok",
          );
        }
      }
      return [
        field,
        Object.fromEntries(allSources.map((source) => [source, metrics(counts[source])])),
      ];
    }),
  );
  return summary as Record<string, Record<string, ReturnType<typeof metrics>>>;
}

/** The pilot's per-request timeout; the submission path uses 5 seconds. */
export const EVALUATION_TIMEOUT_MS = 10_000;

export async function evaluateSyntheticCases(
  cases: SyntheticModerationCase[],
  options: { runLiveGroq?: boolean; apiKey?: string; fetch?: typeof globalThis.fetch } = {},
): Promise<EvaluationRecord[]> {
  const records: EvaluationRecord[] = [];
  for (const testCase of cases) {
    const model = options.runLiveGroq
      ? // Live Groq calls run one at a time to stay inside the provider's rate limit.
        // react-doctor-disable-next-line react-doctor/async-await-in-loop
        await Effect.runPromise(
          classifyWithGroq(
            {
              body: testCase.review.text,
              ...(testCase.chosenName ? { displayName: testCase.chosenName.text } : null),
            },
            options.apiKey ?? "",
            { timeoutMs: EVALUATION_TIMEOUT_MS },
          ).pipe(
            Effect.map((run) => run.classification),
            Effect.provide(FetchHttpClient.layer),
            Effect.provideService(FetchHttpClient.Fetch, options.fetch ?? globalThis.fetch),
          ),
        )
      : {
          status: "not_run" as const,
          reviewDecision: null,
          chosenNameDecision: null,
        };
    records.push(makeEvaluationRecord(testCase, model));
  }
  return records;
}
