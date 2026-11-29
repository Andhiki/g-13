import { Effect, Schema } from "effect";
import { announcementVariants } from "@g13/db/schema/announcements";
import { AdminPageFields } from "../admin/schemas";
import { announcementStatuses, hasValidScheduleWindow } from "./schedule";

export type { AnnouncementStatus } from "./schedule";
export { announcementStatuses } from "./schedule";

export const ANNOUNCEMENT_TITLE_MAX_LENGTH = 40;
export const ANNOUNCEMENT_BODY_MAX_LENGTH = 100;
export const ANNOUNCEMENT_CTA_LABEL_MAX_LENGTH = 24;
export const ANNOUNCEMENT_CTA_LINK_MAX_LENGTH = 500;

export const AnnouncementPageInput = Schema.toStandardSchemaV1(
  Schema.Struct({ ...AdminPageFields, status: Schema.Literals(announcementStatuses) }),
);

const requiredId = Schema.Trim.check(Schema.isMinLength(1), Schema.isMaxLength(100));
const positiveInt = Schema.Int.check(Schema.isGreaterThan(0));

const localizedText = (label: string, max: number) =>
  Schema.Trim.check(
    Schema.isMinLength(1, { message: `Enter the ${label}.` }),
    Schema.isMaxLength(max, { message: `The ${label} must be ${max} characters or fewer.` }),
  );

const ctaLabel = Schema.Trim.check(
  Schema.isMaxLength(ANNOUNCEMENT_CTA_LABEL_MAX_LENGTH, {
    message: `The CTA label must be ${ANNOUNCEMENT_CTA_LABEL_MAX_LENGTH} characters or fewer.`,
  }),
);

export function isValidAnnouncementHref(value: string): boolean {
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

const announcementFields = {
  variant: Schema.Literals(announcementVariants).pipe(
    Schema.withDecodingDefault(Effect.succeed("primary" as const)),
  ),
  titleId: localizedText("Indonesian title", ANNOUNCEMENT_TITLE_MAX_LENGTH),
  titleEn: localizedText("English title", ANNOUNCEMENT_TITLE_MAX_LENGTH),
  bodyId: localizedText("Indonesian message", ANNOUNCEMENT_BODY_MAX_LENGTH),
  bodyEn: localizedText("English message", ANNOUNCEMENT_BODY_MAX_LENGTH),
  ctaOpenInNewTab: Schema.Boolean.pipe(Schema.withDecodingDefault(Effect.succeed(false))),
  ctaHref: Schema.Trim.check(
    Schema.isMaxLength(ANNOUNCEMENT_CTA_LINK_MAX_LENGTH, {
      message: `The CTA link must be ${ANNOUNCEMENT_CTA_LINK_MAX_LENGTH} characters or fewer.`,
    }),
    Schema.makeFilter((value: string) =>
      value === "" || isValidAnnouncementHref(value)
        ? undefined
        : "Enter a full https:// address or a path starting with /.",
    ),
  ),
  ctaLabelId: ctaLabel,
  ctaLabelEn: ctaLabel,
  startsAt: Schema.Int.check(Schema.isGreaterThan(0, { message: "Pick a start date." })),
  endsAt: Schema.NullOr(positiveInt),
  countdownAt: Schema.NullOr(positiveInt).pipe(Schema.withDecodingDefault(Effect.succeed(null))),
  enabled: Schema.Boolean,
};

/** The admin form's fields; the form also checks that the expiry follows the start. */
export const announcementFieldNames = [
  "variant",
  "titleId",
  "titleEn",
  "bodyId",
  "bodyEn",
  "ctaOpenInNewTab",
  "ctaHref",
  "ctaLabelId",
  "ctaLabelEn",
  "startsAt",
  "endsAt",
  "countdownAt",
  "enabled",
] as const satisfies ReadonlyArray<keyof typeof announcementFields>;

/** An announcement may run forever, but it may not expire before it starts. */
export const AnnouncementFields = Schema.toStandardSchemaV1(
  Schema.Struct(announcementFields).check(
    Schema.makeFilter((window: { startsAt: number; endsAt: number | null }) =>
      hasValidScheduleWindow(window)
        ? undefined
        : { path: ["endsAt"], issue: "The expiry date must be after the start date." },
    ),
  ),
);
export type AnnouncementFields = typeof AnnouncementFields.Type;

const confirmedConflictIds = Schema.optional(Schema.Array(requiredId));

// Server inputs leave the window rule to the service, which reports INVALID_SCHEDULE.
export const CreateAnnouncementInput = Schema.toStandardSchemaV1(
  Schema.Struct({ ...announcementFields, confirmedConflictIds }),
);
export type CreateAnnouncementInput = typeof CreateAnnouncementInput.Type;

export const UpdateAnnouncementInput = Schema.toStandardSchemaV1(
  Schema.Struct({ ...announcementFields, confirmedConflictIds, announcementId: requiredId }),
);
export type UpdateAnnouncementInput = typeof UpdateAnnouncementInput.Type;

export const AnnouncementLifecycleInput = Schema.toStandardSchemaV1(
  Schema.Struct({
    announcementId: requiredId,
    action: Schema.Literals(["enable", "disable", "delete"]),
    confirmedConflictIds,
  }),
);
export type AnnouncementLifecycleInput = typeof AnnouncementLifecycleInput.Type;

/** Fields the admin search matches; the UI may highlight only these. */
export const announcementSearchFields = ["id", "titleId", "titleEn"] as const;
