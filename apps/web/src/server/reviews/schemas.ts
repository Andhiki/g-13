import { Effect, Schema } from "effect";
import { CourseId } from "@g13/domain/courses";
import { LecturerId } from "@g13/domain/lecturers";
import { ReviewId } from "@g13/domain/reviews";
import { AdminPageFields } from "../admin/schemas";
import { reviewStates } from "./moderation";

export const reviewOrders = ["newest", "oldest", "highest", "lowest"] as const;
export type ReviewOrder = (typeof reviewOrders)[number];
export const defaultReviewOrder = "newest" satisfies ReviewOrder;

export const REVIEW_BODY_MIN_LENGTH = 20;
export const REVIEW_BODY_MAX_LENGTH = 1000;

const trimmedText = (max: number) => Schema.Trim.check(Schema.isMaxLength(max));
const requiredText = (max: number) =>
  Schema.Trim.check(Schema.isMinLength(1), Schema.isMaxLength(max));
/** An academic term exactly as the form's list offers it, such as `2026/2027 Ganjil`. */
const academicTerm = Schema.Trim.check(
  Schema.makeFilter((value: string) => {
    const match = /^(\d{4})\/(\d{4}) (?:Ganjil|Genap)$/.exec(value);
    return match !== null && Number(match[2]) === Number(match[1]) + 1;
  }),
);
const rating = Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 5 }));
const orNull = <S extends Schema.Top>(schema: S) =>
  Schema.NullOr(schema).pipe(Schema.withDecodingDefault(Effect.succeed(null)));

const submissionFields = {
  lecturerId: LecturerId,
  courseId: CourseId,
  termLabel: academicTerm,
  clarity: rating,
  support: rating,
  organization: rating,
  body: Schema.Trim.check(
    Schema.isMinLength(REVIEW_BODY_MIN_LENGTH),
    Schema.isMaxLength(REVIEW_BODY_MAX_LENGTH),
  ),
};
const anonymousSubmission = { ...submissionFields, anonymous: Schema.Literal(true) };
const namedSubmission = {
  ...submissionFields,
  anonymous: Schema.Literal(false),
  authorName: requiredText(80),
};

/** Form fields, in the order the submission form shows them. */
const submissionFieldNames = [
  "lecturerId",
  "courseId",
  "termLabel",
  "anonymous",
  "authorName",
  "clarity",
  "support",
  "organization",
  "body",
] as const;
export type SubmissionField = (typeof submissionFieldNames)[number];
export const isSubmissionField = Schema.is(Schema.Literals(submissionFieldNames));

export const ReviewSubmission = Schema.toStandardSchemaV1(
  Schema.Union([Schema.Struct(anonymousSubmission), Schema.Struct(namedSubmission)]),
);
export type ReviewSubmissionInput = typeof ReviewSubmission.Encoded;
export type ReviewSubmission = typeof ReviewSubmission.Type;

const uuidV4 = Schema.isPattern(
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
);
const BrowserId = Schema.String.check(uuidV4);
/** Submissions get random UUIDs, so a held review the browser remembers must be one. */
const PendingReviewId = ReviewId.check(uuidV4);

const CoursePickerCursor = Schema.Struct({
  name: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(200)),
  id: CourseId,
});
export type CoursePickerCursor = typeof CoursePickerCursor.Type;

export const CoursePickerInput = Schema.toStandardSchemaV1(
  Schema.Struct({
    cursor: orNull(CoursePickerCursor),
    query: trimmedText(120).pipe(Schema.withDecodingDefault(Effect.succeed(""))),
    language: Schema.Literals(["id", "en"]),
  }),
);
export type CoursePickerInput = typeof CoursePickerInput.Type;

const LecturerReviewCursor = Schema.Struct({
  id: ReviewId,
  createdAt: Schema.Int,
  rating: Schema.Int.check(Schema.isBetween({ minimum: 3, maximum: 15 })),
});
export type LecturerReviewCursor = typeof LecturerReviewCursor.Type;

export const LecturerReviewsInput = Schema.toStandardSchemaV1(
  Schema.Struct({
    lecturerId: LecturerId,
    courseId: orNull(CourseId),
    order: Schema.Literals(reviewOrders).pipe(
      Schema.withDecodingDefault(Effect.succeed(defaultReviewOrder)),
    ),
    cursor: orNull(LecturerReviewCursor),
  }),
);
export type LecturerReviewsInput = typeof LecturerReviewsInput.Type;

export const isPendingReviewId = Schema.is(PendingReviewId);
export const pendingReviewBatchSize = 90;
export const OwnPendingReviewsInput = Schema.toStandardSchemaV1(
  Schema.Struct({
    lecturerId: LecturerId,
    reviewIds: Schema.Array(PendingReviewId).check(
      Schema.isMinLength(1),
      Schema.isMaxLength(pendingReviewBatchSize),
    ),
  }),
);

export const BrowserLikesInput = Schema.toStandardSchemaV1(Schema.Struct({ browserId: BrowserId }));

export const ReviewLikeInput = Schema.toStandardSchemaV1(
  Schema.Struct({ reviewId: ReviewId, browserId: BrowserId, liked: Schema.Boolean }),
);
export type ReviewLikeInput = typeof ReviewLikeInput.Type;

const publishFields = {
  browserId: Schema.optional(Schema.NullOr(BrowserId)),
  turnstileToken: requiredText(2048),
};
export const PublishReviewInput = Schema.toStandardSchemaV1(
  Schema.Union([
    Schema.Struct({ ...anonymousSubmission, ...publishFields }),
    Schema.Struct({ ...namedSubmission, ...publishFields }),
  ]),
);

export const reviewStatuses = ["all", ...reviewStates] as const;
export type ReviewStatus = (typeof reviewStatuses)[number];
export const ModerationPageInput = Schema.toStandardSchemaV1(
  Schema.Struct({ ...AdminPageFields, status: Schema.Literals(reviewStatuses) }),
);

export const ModerationReviewInput = Schema.toStandardSchemaV1(
  Schema.Struct({ reviewId: ReviewId }),
);

/** Fields the admin search matches; the UI may highlight only these. */
export const reviewSearchFields = [
  "lecturerName",
  "courseCode",
  "courseNameId",
  "courseNameEn",
  "termLabel",
  "authorName",
  "body",
] as const;
