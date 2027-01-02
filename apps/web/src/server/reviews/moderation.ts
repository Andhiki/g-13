import { Schema } from "effect";
import { ReviewId, ReviewStatus } from "@g13/domain/reviews";
import type { ReviewPendingReason } from "@g13/domain/reviews";

/** A review as moderators see it. Deletion is final, so it outranks the stored status. */
export const reviewStates = ["pending", "published", "hidden", "deleted"] as const;
export type ReviewState = (typeof reviewStates)[number];

export function reviewState(review: { status: ReviewStatus; deletedAt: Date | null }): ReviewState {
  return review.deletedAt === null ? review.status : "deleted";
}

/** Moderation actions, in the order the dashboard offers them. */
const reviewActionNames = ["approve", "restore", "hide", "delete"] as const;
export type ReviewAction = (typeof reviewActionNames)[number];

/**
 * Legal moderation moves: the states each action accepts and the state it
 * leaves. The server enforces this table and the dashboard offers exactly
 * these moves, plus `reopen` to undo an approve or a hide. A deleted review
 * accepts nothing.
 */
export const reviewTransitions: Record<
  ReviewAction | "reopen",
  { from: ReviewStatus[]; to: ReviewState }
> = {
  approve: { from: ["pending"], to: "published" },
  restore: { from: ["hidden"], to: "published" },
  hide: { from: ["pending", "published"], to: "hidden" },
  delete: { from: ["pending", "published", "hidden"], to: "deleted" },
  reopen: { from: ["published", "hidden"], to: "pending" },
};

/** The actions a review in this state accepts. */
export function reviewActions(state: ReviewState): ReviewAction[] {
  return reviewActionNames.filter((action) =>
    reviewTransitions[action].from.some((from) => from === state),
  );
}

export const ModerateReviewInput = Schema.toStandardSchemaV1(
  Schema.Struct({
    reviewId: ReviewId,
    action: Schema.Literals([...reviewActionNames, "reopen"]),
    /** The state the moderator acted on. The move fails if the review has left it. */
    from: ReviewStatus,
  }),
);
export type ModerateReviewInput = typeof ModerateReviewInput.Type;

const pendingReasonText = {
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
