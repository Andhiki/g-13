import { z } from "zod";
import type { ReviewPendingReason } from "@g13/db/schema/lecturer-reviews";

const nonEmpty = z.string().trim().min(1);
const requiredId = () => nonEmpty.max(100);

/** A review as moderators see it. Deletion is final, so it outranks the stored status. */
export const reviewStates = ["pending", "published", "hidden", "deleted"] as const;
export type ReviewState = (typeof reviewStates)[number];
type StoredReviewState = Exclude<ReviewState, "deleted">;

export function reviewState(review: {
  status: StoredReviewState;
  deletedAt: Date | null;
}): ReviewState {
  return review.deletedAt === null ? review.status : "deleted";
}

/** Moderation actions, in the order the dashboard offers them. */
const reviewActionSchema = z.enum(["approve", "restore", "hide", "delete"]);
export type ReviewAction = z.infer<typeof reviewActionSchema>;

/**
 * Legal moderation moves: the states each action accepts and the state it
 * leaves. The server enforces this table and the dashboard offers exactly
 * these moves. A deleted review accepts nothing.
 */
export const reviewTransitions: Record<
  ReviewAction,
  { from: StoredReviewState[]; to: ReviewState }
> = {
  approve: { from: ["pending"], to: "published" },
  restore: { from: ["hidden"], to: "published" },
  hide: { from: ["pending", "published"], to: "hidden" },
  delete: { from: ["pending", "published", "hidden"], to: "deleted" },
};

/** The actions a review in this state accepts. */
export function reviewActions(state: ReviewState): ReviewAction[] {
  return reviewActionSchema.options.filter((action) =>
    reviewTransitions[action].from.some((from) => from === state),
  );
}

export const moderateReviewSchema = z.object({
  reviewId: requiredId(),
  action: reviewActionSchema,
});

export type ModerateReviewInput = z.infer<typeof moderateReviewSchema>;

const pendingReasonText = {
  "low-rating": "A rating of 2 or lower",
  "contact-details": "Contact details or a link",
  moderation: "Flagged by text moderation",
  contextual: "Flagged by contextual moderation",
  profanity: "Profanity",
  unscorable: "Moderation could not score the text",
} satisfies Record<ReviewPendingReason, string>;

/** Why a pending review was held. Empty for reviews submitted before reasons were stored. */
export function pendingReasonLabels(reasons: readonly ReviewPendingReason[] | null): string[] {
  return (reasons ?? []).map((reason) => pendingReasonText[reason]);
}
