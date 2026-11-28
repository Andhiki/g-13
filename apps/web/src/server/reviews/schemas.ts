import { z } from "zod";
import { adminPageSchema } from "../admin/schemas";
import { reviewStates } from "./moderation";

export const reviewOrders = ["newest", "oldest", "highest", "lowest"] as const;
export type ReviewOrder = (typeof reviewOrders)[number];
export const defaultReviewOrder = "newest" satisfies ReviewOrder;

export const REVIEW_BODY_MIN_LENGTH = 20;
export const REVIEW_BODY_MAX_LENGTH = 1000;

const trimmed = z.string().trim();
const trimmedText = (max: number) => trimmed.max(max);
const requiredTrimmed = (max: number) => trimmed.min(1).max(max);
const integerRating = z.number().int();
const ratingScore = () => integerRating.min(1).max(5);

const submissionFieldsSchema = z.object({
  lecturerId: requiredTrimmed(100),
  courseId: requiredTrimmed(100),
  termLabel: requiredTrimmed(60),
  clarity: ratingScore(),
  support: ratingScore(),
  organization: ratingScore(),
  body: trimmed.min(REVIEW_BODY_MIN_LENGTH).max(REVIEW_BODY_MAX_LENGTH),
});

export const submissionFieldSchema = submissionFieldsSchema
  .extend({ anonymous: z.boolean(), authorName: z.string() })
  .keyof();

export const submissionInputSchema = z
  .discriminatedUnion("anonymous", [
    submissionFieldsSchema.extend({ anonymous: z.literal(true) }),
    submissionFieldsSchema.extend({
      anonymous: z.literal(false),
      authorName: requiredTrimmed(80),
    }),
  ])
  .transform((value) => ({
    ...value,
    authorName: value.anonymous ? "" : value.authorName,
  }));

export type ReviewSubmissionInput = z.input<typeof submissionInputSchema>;
export type ReviewSubmission = z.output<typeof submissionInputSchema>;
export type SubmissionField = z.output<typeof submissionFieldSchema>;

const browserIdSchema = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);

const coursePickerCursorSchema = z.object({
  name: z.string().min(1).max(200),
  id: z.string().min(1).max(128),
});
export type CoursePickerCursor = z.infer<typeof coursePickerCursorSchema>;

export const coursePickerInputSchema = z.object({
  cursor: coursePickerCursorSchema.nullable().default(null),
  query: trimmedText(120).default(""),
  language: z.enum(["id", "en"]),
});
export type CoursePickerInput = z.infer<typeof coursePickerInputSchema>;

const lecturerIdSchema = z.string().min(1);
const lecturerReviewCursorSchema = z.object({
  id: z.string().min(1),
  createdAt: z.number().int(),
  rating: z.number().int().min(3).max(15),
});
export type LecturerReviewCursor = z.infer<typeof lecturerReviewCursorSchema>;

export const lecturerReviewsInputSchema = z.object({
  lecturerId: lecturerIdSchema,
  courseId: z.string().min(1).nullable().default(null),
  order: z.enum(reviewOrders).default(defaultReviewOrder),
  cursor: lecturerReviewCursorSchema.nullable().default(null),
});
export type LecturerReviewsInput = z.infer<typeof lecturerReviewsInputSchema>;

export const pendingReviewIdSchema = browserIdSchema;
export const pendingReviewBatchSize = 90;
export const ownPendingReviewsInputSchema = z.object({
  lecturerId: lecturerIdSchema,
  reviewIds: z.array(pendingReviewIdSchema).min(1).max(pendingReviewBatchSize),
});
export const browserLikesInputSchema = z.object({ browserId: browserIdSchema });
export const reviewLikeInputSchema = z.object({
  reviewId: z.string().min(1),
  browserId: browserIdSchema,
  liked: z.boolean(),
});
export type ReviewLikeInput = z.output<typeof reviewLikeInputSchema>;

export const publishReviewInputSchema = submissionInputSchema.and(
  z.object({
    browserId: browserIdSchema.nullable().optional(),
    turnstileToken: trimmedText(2048).min(1),
  }),
);

export const reviewStatusSchema = z.enum(["all", ...reviewStates]);
export const moderationPageSchema = adminPageSchema.extend({ status: reviewStatusSchema });
export type ReviewStatus = z.infer<typeof reviewStatusSchema>;

export const moderationReviewSchema = z.object({ reviewId: requiredTrimmed(100) });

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
