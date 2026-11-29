import { Schema } from "effect";
import { IdString } from "./id";
import { UserId } from "./users";

export const AnnouncementId = IdString.pipe(Schema.brand("AnnouncementId"));
export type AnnouncementId = typeof AnnouncementId.Type;

export const announcementVariants = ["primary", "error", "neutral"] as const;
export const AnnouncementVariant = Schema.Literals(announcementVariants);
export type AnnouncementVariant = typeof AnnouncementVariant.Type;

export const Announcement = Schema.Struct({
  id: AnnouncementId,
  variant: AnnouncementVariant,
  titleId: Schema.String,
  titleEn: Schema.String,
  bodyId: Schema.String,
  bodyEn: Schema.String,
  ctaOpenInNewTab: Schema.Boolean,
  ctaHref: Schema.NullOr(Schema.String),
  ctaLabelId: Schema.NullOr(Schema.String),
  ctaLabelEn: Schema.NullOr(Schema.String),
  startsAt: Schema.Date,
  endsAt: Schema.NullOr(Schema.Date),
  countdownAt: Schema.NullOr(Schema.Date),
  enabled: Schema.Boolean,
  createdById: Schema.NullOr(UserId),
  createdAt: Schema.Date,
  updatedAt: Schema.Date,
});
export type Announcement = typeof Announcement.Type;
