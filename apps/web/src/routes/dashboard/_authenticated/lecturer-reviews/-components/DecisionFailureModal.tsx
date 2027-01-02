import { Button } from "@/ui/button";
import { Modal } from "@/ui/modal";
import { Typography } from "@/ui/typography";
import { actionError } from "../../-client/action-error";
import type { useReviewDecisions } from "../-client/useReviewDecisions";

/** Says which decisions did not save. One dialog, however many failed in a row. */
export function DecisionFailureModal({
  decisions: { failures, dismissFailures },
}: {
  decisions: ReturnType<typeof useReviewDecisions>;
}) {
  return (
    <Modal.Root
      open={failures.length > 0}
      onOpenChange={(open) => {
        if (!open) dismissFailures();
      }}
    >
      <Modal.Content>
        <Modal.Header>
          <Modal.Title asChild>
            <Typography as="h2" variant="subtitle2" color="strong">
              Not saved
            </Typography>
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="space-y-3">
          {failures.map(({ decision: { review, action }, undoing, error }) => (
            <Typography key={`${review.id}/${action}`} variant="paragraph" color="muted">
              <strong className="text-text-strong-950">
                {review.lecturerName} · {review.authorName}
              </strong>
              .{" "}
              {actionError(
                error,
                undoing ? "Could not undo this." : `Could not ${action} this review.`,
                { CONFLICT: "Someone else changed this review first, so their change stays." },
              )}
            </Typography>
          ))}
        </Modal.Body>
        <Modal.Footer>
          <Button.Root size="xsmall" variant="neutral" mode="stroke" wide onClick={dismissFailures}>
            Close
          </Button.Root>
        </Modal.Footer>
      </Modal.Content>
    </Modal.Root>
  );
}
