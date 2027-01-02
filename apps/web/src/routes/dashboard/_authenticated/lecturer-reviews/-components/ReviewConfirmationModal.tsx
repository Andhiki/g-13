import { useMutation, useQueryClient } from "@tanstack/react-query";
import { changeReviewVisibility } from "@/server/reviews/handler";
import { reviewState, reviewTransitions } from "@/server/reviews/moderation";
import { actionError, alreadyChanged } from "../../-client/action-error";
import { ConfirmActionModal } from "../../-components/ConfirmActionModal";
import { ConfirmationChange } from "../../-components/ConfirmationChange";
import { EnumBadge } from "../../-components/EnumBadge";
import { useRefreshReviews } from "../-client/useReviewDecisions";
import type { AdminReview } from "./AdminReviewRow";
import { reviewActionDisplay, reviewStatusAppearance } from "./review-actions";

/** Restore and Delete ask first; Approve and Hide save at once and offer Undo. */
export type ReviewConfirmation = { review: AdminReview; action: "restore" | "delete" };

const REVIEW_ACTION_SUMMARIES: Record<ReviewConfirmation["action"], string> = {
  delete:
    "This removes the review from public listings and scores. The record stays stored and cannot be restored here.",
  restore: "Publish this review again and include it in public scores.",
};

function useConfirmedMove(onModerated: (review: AdminReview) => void) {
  const queryClient = useQueryClient();
  const refresh = useRefreshReviews();
  return useMutation({
    mutationFn: ({ review, action }: ReviewConfirmation) =>
      changeReviewVisibility({ data: { reviewId: review.id, action, from: review.status } }),
    onSuccess: async (_result, { review }) => {
      await refresh();
      onModerated(review);
    },
    // A rejected move usually means another moderator changed the review first.
    onError: () => queryClient.invalidateQueries({ queryKey: ["admin"] }),
  });
}

export function ReviewConfirmationModal({
  confirmation,
  onClose,
  onConfirmed,
}: {
  confirmation: ReviewConfirmation | null;
  onClose: () => void;
  onConfirmed: (review: AdminReview) => void;
}) {
  const mutation = useConfirmedMove(onConfirmed);
  const action = confirmation?.action ?? "restore";

  return (
    <ConfirmActionModal
      open={confirmation !== null}
      destructive={action === "delete"}
      title={`Confirm ${confirmation?.action ?? ""}`}
      description={
        <span>
          <strong className="text-text-strong-950">
            {confirmation?.review.lecturerName} · {confirmation?.review.authorName}
          </strong>
          . {REVIEW_ACTION_SUMMARIES[action]}
        </span>
      }
      confirmLabel={`${reviewActionDisplay[action].label} review`}
      error={
        mutation.isError
          ? actionError(mutation.error, "Could not update the review.", {
              CONFLICT: alreadyChanged,
            })
          : undefined
      }
      pending={mutation.isPending}
      onClose={() => {
        mutation.reset();
        onClose();
      }}
      onConfirm={() => {
        if (confirmation) mutation.mutate(confirmation);
      }}
    >
      {confirmation && (
        <ConfirmationChange
          from={<EnumBadge appearance={reviewStatusAppearance[reviewState(confirmation.review)]} />}
          to={
            <EnumBadge
              appearance={reviewStatusAppearance[reviewTransitions[confirmation.action].to]}
            />
          }
        />
      )}
    </ConfirmActionModal>
  );
}
