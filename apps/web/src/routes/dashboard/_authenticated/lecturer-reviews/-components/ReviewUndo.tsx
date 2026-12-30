import { RiArrowGoBackLine, RiCheckboxCircleFill } from "@remixicon/react";
import { Button } from "@/ui/button";
import { Typography } from "@/ui/typography";
import { reviewStatusAppearance } from "./review-actions";
import { reviewTransitions } from "@/server/reviews/moderation";
import type { useReviewDecisions } from "../-client/useReviewDecisions";

/** The latest decision in one fixed spot, and the button that takes it back. */
export function ReviewUndo({
  decisions: { latest, undoing },
  onUndo,
}: {
  decisions: ReturnType<typeof useReviewDecisions>;
  onUndo: () => void;
}) {
  const saving = latest !== undefined && latest.savedAt === undefined;
  return (
    <div role="status" className="flex min-w-0 items-center gap-1.5">
      {latest && (
        <>
          {!saving && (
            <RiCheckboxCircleFill
              aria-hidden="true"
              className="size-3.5 shrink-0 text-success-dark"
            />
          )}
          <Typography as="span" variant="caption" color="muted" className="min-w-0 truncate">
            {saving ? "Saving…" : reviewStatusAppearance[reviewTransitions[latest.action].to].label}
            <span className="in-[header]:max-sm:hidden"> · {latest.review.authorName}</span>
          </Typography>
          <Button.Root
            size="xxsmall"
            variant="neutral"
            mode="stroke"
            compact
            steady
            className="max-md:h-8"
            isLoading={undoing}
            disabled={saving}
            onClick={onUndo}
          >
            <RiArrowGoBackLine aria-hidden="true" className="size-3.5" />
            Undo
          </Button.Root>
        </>
      )}
    </div>
  );
}
