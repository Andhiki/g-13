import { expect, it } from "bun:test";
import {
  ANNOUNCEMENT_BODY_MAX_LENGTH,
  ANNOUNCEMENT_CTA_LABEL_MAX_LENGTH,
  ANNOUNCEMENT_CTA_LINK_MAX_LENGTH,
  ANNOUNCEMENT_TITLE_MAX_LENGTH,
  CreateAnnouncementInput,
} from "./schemas";
import { validateInput } from "../validation";

const atLimitInput: CreateAnnouncementInput = {
  titleId: "a".repeat(ANNOUNCEMENT_TITLE_MAX_LENGTH),
  titleEn: "a".repeat(ANNOUNCEMENT_TITLE_MAX_LENGTH),
  bodyId: "a".repeat(ANNOUNCEMENT_BODY_MAX_LENGTH),
  bodyEn: "a".repeat(ANNOUNCEMENT_BODY_MAX_LENGTH),
  ctaLabelId: "a".repeat(ANNOUNCEMENT_CTA_LABEL_MAX_LENGTH),
  ctaLabelEn: "a".repeat(ANNOUNCEMENT_CTA_LABEL_MAX_LENGTH),
  ctaHref: `/${"a".repeat(ANNOUNCEMENT_CTA_LINK_MAX_LENGTH - 1)}`,
  ctaOpenInNewTab: false,
  startsAt: 1,
  endsAt: null,
  countdownAt: null,
  variant: "primary",
  enabled: true,
};

const cappedFields = [
  {
    field: "titleId",
    locale: "Indonesian",
    limit: ANNOUNCEMENT_TITLE_MAX_LENGTH,
    messageLabel: "Indonesian title",
  },
  {
    field: "titleEn",
    locale: "English",
    limit: ANNOUNCEMENT_TITLE_MAX_LENGTH,
    messageLabel: "English title",
  },
  {
    field: "bodyId",
    locale: "Indonesian",
    limit: ANNOUNCEMENT_BODY_MAX_LENGTH,
    messageLabel: "Indonesian message",
  },
  {
    field: "bodyEn",
    locale: "English",
    limit: ANNOUNCEMENT_BODY_MAX_LENGTH,
    messageLabel: "English message",
  },
  {
    field: "ctaLabelId",
    locale: "Indonesian",
    limit: ANNOUNCEMENT_CTA_LABEL_MAX_LENGTH,
    messageLabel: "CTA label",
  },
  {
    field: "ctaLabelEn",
    locale: "English",
    limit: ANNOUNCEMENT_CTA_LABEL_MAX_LENGTH,
    messageLabel: "CTA label",
  },
] as const;

it("accepts announcement copy exactly at each character cap", () => {
  expect(validateInput(CreateAnnouncementInput, atLimitInput).success).toBe(true);
});

it(`keeps the CTA link cap at ${ANNOUNCEMENT_CTA_LINK_MAX_LENGTH} characters`, () => {
  const result = validateInput(CreateAnnouncementInput, {
    ...atLimitInput,
    ctaHref: `/${"a".repeat(ANNOUNCEMENT_CTA_LINK_MAX_LENGTH)}`,
  });

  expect(result.success).toBe(false);
  if (result.success) return;
  expect(result.issues).toContainEqual({
    field: "ctaHref",
    message: `The CTA link must be ${ANNOUNCEMENT_CTA_LINK_MAX_LENGTH} characters or fewer.`,
  });
});

for (const { field, locale, limit, messageLabel } of cappedFields) {
  it(`rejects an over-limit ${locale} ${field} with its limit`, () => {
    const result = validateInput(CreateAnnouncementInput, {
      ...atLimitInput,
      [field]: "a".repeat(limit + 1),
    });

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.issues).toContainEqual({
      field,
      message: `The ${messageLabel} must be ${limit} characters or fewer.`,
    });
  });
}
