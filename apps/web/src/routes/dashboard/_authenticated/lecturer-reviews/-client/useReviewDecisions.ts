import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { failureCode } from "@/server/failure-code";
import { changeReviewVisibility } from "@/server/reviews/handler";
import { reviewState, reviewTransitions } from "@/server/reviews/moderation";
import type { ModerateReviewInput } from "@/server/reviews/moderation";
import type { ReviewStatus } from "@/server/reviews/schemas";
import type { AdminReview } from "../-components/AdminReviewRow";

type ReviewDecision = {
  review: AdminReview;
  action: "approve" | "hide";
  /** When the server accepted it; undefined while it saves. */
  savedAt?: number;
};

type DecisionFailure = { decision: ReviewDecision; undoing: boolean; error: unknown };

function moveInput({ review, action }: ReviewDecision): ModerateReviewInput {
  return { reviewId: review.id, action, from: review.status };
}

function undoInput({ review, action }: ReviewDecision): ModerateReviewInput {
  return review.status === "published"
    ? { reviewId: review.id, action: "restore", from: "hidden" }
    : {
        reviewId: review.id,
        action: "reopen",
        from: action === "approve" ? "published" : "hidden",
      };
}

const isSame = (a: ReviewDecision, b: ReviewDecision) =>
  a.review.id === b.review.id && a.action === b.action;

export function useRefreshReviews() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin"] }),
      queryClient.invalidateQueries({ queryKey: ["lecturer-reviews"] }),
      queryClient.invalidateQueries({ queryKey: ["notifications"] }),
    ]);
}

/**
 * Approve and Hide without a confirmation: the list changes at once, the save follows, and Undo
 * takes back the latest decision, then the one before it.
 */
export function useReviewDecisions() {
  const refresh = useRefreshReviews();
  const [decisions, setDecisions] = useState<readonly ReviewDecision[]>([]);
  const [failures, setFailures] = useState<readonly DecisionFailure[]>([]);
  const latest = decisions.at(-1);

  const drop = (decision: ReviewDecision) =>
    setDecisions((current) => current.filter((other) => !isSame(other, decision)));

  const handleError = (error: unknown, decision: ReviewDecision, undoing: boolean) => {
    setFailures((current) => [...current, { decision, undoing, error }]);
    const conflict = failureCode(error) === "CONFLICT";
    // An undo that never reached the server can be tried again.
    if (!undoing || conflict) drop(decision);
    if (conflict) return refresh();
  };

  const decideMutation = useMutation({
    mutationFn: (decision: ReviewDecision) => changeReviewVisibility({ data: moveInput(decision) }),
    onSuccess: (_result, decision) => {
      const savedAt = Date.now();
      setDecisions((current) =>
        current.map((other) => (isSame(other, decision) ? { ...other, savedAt } : other)),
      );
      return refresh();
    },
    onError: (error, decision) => handleError(error, decision, false),
  });

  const undoMutation = useMutation({
    mutationFn: (decision: ReviewDecision) => changeReviewVisibility({ data: undoInput(decision) }),
    onSuccess: (_result, decision) => {
      drop(decision);
      return refresh();
    },
    onError: (error, decision) => handleError(error, decision, true),
  });

  return {
    latest,
    undoing: undoMutation.isPending && undoMutation.variables === latest,
    failures,
    dismissFailures: () => setFailures([]),
    /** Returns false, changing nothing, while an earlier move of this review still saves. */
    decide: (review: AdminReview, action: ReviewDecision["action"]) => {
      // One move at a time per review: the next one has to start from the saved state.
      if (decisions.some((other) => other.review.id === review.id && !other.savedAt)) {
        return false;
      }
      if (undoMutation.isPending && undoMutation.variables.review.id === review.id) return false;
      const decision = { review, action };
      setDecisions((current) => [...current, decision]);
      decideMutation.mutate(decision);
      return true;
    },
    undo: (onUndone: (review: AdminReview) => void) => {
      if (latest) undoMutation.mutate(latest, { onSuccess: () => onUndone(latest.review) });
    },
    /** Forgets a review that has since been restored or deleted, which its Undo cannot reverse. */
    forget: (reviewId: AdminReview["id"]) =>
      setDecisions((current) => current.filter(({ review }) => review.id !== reviewId)),
    /** The tab's rows with every decision applied that `rows`, loaded at `loadedAt`, predate. */
    applyTo: (rows: readonly AdminReview[], loadedAt: number, status: ReviewStatus) => {
      const moved = new Map(
        decisions
          .filter(({ savedAt }) => savedAt === undefined || loadedAt <= savedAt)
          .map(({ review, action }) => [review.id, reviewTransitions[action].to] as const),
      );
      return rows.flatMap((review) => {
        const to = moved.get(review.id);
        if (to === undefined || to === "deleted") return [review];
        const next = { ...review, status: to };
        return status === "all" || reviewState(next) === status ? [next] : [];
      });
    },
  };
}
