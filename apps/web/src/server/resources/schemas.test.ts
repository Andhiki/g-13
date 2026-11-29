import { expect, it } from "bun:test";
import { validateInput } from "../validation";
import { RESOURCE_FIELD_LIMITS, ResourceFields } from "./schemas";

const validFields: ResourceFields = {
  titleId: "Arsip ujian HIMAKOM",
  titleEn: "HIMAKOM exam archive",
  descriptionId: "Arsip ujian dari HIMAKOM.",
  descriptionEn: "Exam archive from HIMAKOM.",
  url: "https://example.com/resources",
};

function firstMessage(input: ResourceFields) {
  const result = validateInput(ResourceFields, input);
  return result.success ? undefined : result.issues[0]?.message;
}

it("accepts values exactly at the limit", () => {
  const atLimitUrl = `https://example.com/${"a".repeat(
    RESOURCE_FIELD_LIMITS.url - "https://example.com/".length,
  )}`;
  expect(atLimitUrl.length).toBe(RESOURCE_FIELD_LIMITS.url);

  expect(
    firstMessage({
      ...validFields,
      titleId: "a".repeat(RESOURCE_FIELD_LIMITS.title),
      titleEn: "a".repeat(RESOURCE_FIELD_LIMITS.title),
      descriptionId: "a".repeat(RESOURCE_FIELD_LIMITS.description),
      descriptionEn: "a".repeat(RESOURCE_FIELD_LIMITS.description),
      url: atLimitUrl,
    }),
  ).toBeUndefined();
});

it("rejects over-limit fields with a readable message", () => {
  expect(
    firstMessage({ ...validFields, titleId: "a".repeat(RESOURCE_FIELD_LIMITS.title + 1) }),
  ).toBe(`The Indonesian title must be ${RESOURCE_FIELD_LIMITS.title} characters or fewer.`);
  expect(
    firstMessage({ ...validFields, titleEn: "a".repeat(RESOURCE_FIELD_LIMITS.title + 1) }),
  ).toBe(`The English title must be ${RESOURCE_FIELD_LIMITS.title} characters or fewer.`);
  expect(
    firstMessage({
      ...validFields,
      descriptionId: "a".repeat(RESOURCE_FIELD_LIMITS.description + 1),
    }),
  ).toBe(
    `The Indonesian description must be ${RESOURCE_FIELD_LIMITS.description} characters or fewer.`,
  );
  expect(
    firstMessage({
      ...validFields,
      descriptionEn: "a".repeat(RESOURCE_FIELD_LIMITS.description + 1),
    }),
  ).toBe(
    `The English description must be ${RESOURCE_FIELD_LIMITS.description} characters or fewer.`,
  );
  expect(
    firstMessage({
      ...validFields,
      url: `https://example.com/${"a".repeat(RESOURCE_FIELD_LIMITS.url)}`,
    }),
  ).toBe(`The link must be ${RESOURCE_FIELD_LIMITS.url} characters or fewer.`);
});
