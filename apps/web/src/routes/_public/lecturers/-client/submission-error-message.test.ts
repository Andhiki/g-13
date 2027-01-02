import { expect, test } from "bun:test";
import { likeErrorMessage, submissionErrorMessage } from "./submission-error-message";

const text = (key: string, values?: Record<string, unknown>) =>
  key.replace("{{time}}", String(values?.time));
const resetAt = new Date(2026, 10, 25, 14, 0).getTime();

test("a rate-limited submission or like formats the server reset time in local time", () => {
  const error = { code: "RATE_LIMITED", resetAt };
  expect(submissionErrorMessage(error, text)).toBe("Submission limit reached. Resets at 14:00.");
  expect(likeErrorMessage(error, text)).toBe("Like limit reached. Resets at 14:00.");
});

test("review failure codes map to their messages", () => {
  expect(submissionErrorMessage({ code: "CAPTCHA_REJECTED" }, text)).toBe(
    "Security verification failed. Please try again.",
  );
  expect(submissionErrorMessage({ code: "UNAVAILABLE" }, text)).toBe(
    "Your review was not sent because of a problem on our side. Nothing you wrote is lost. Submit it again in a few minutes.",
  );
});

test("anything that is not a review failure gets the generic message", () => {
  for (const error of [new Error("INTERNAL_ERROR"), null, { code: 1 }, "x"]) {
    expect(submissionErrorMessage(error, text)).toBe(
      "Could not confirm submission. Refresh the page before trying again.",
    );
    expect(likeErrorMessage(error, text)).toBe("Could not update like. Please try again.");
  }
});
