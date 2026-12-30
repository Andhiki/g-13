import { RiCheckLine, RiDeleteBinLine, RiEyeLine, RiEyeOffLine } from "@remixicon/react";
import type { RemixiconComponentType } from "@remixicon/react";
import type { EnumAppearance } from "@/curriculum/category-appearance";
import type { ReviewAction, ReviewState } from "@/server/reviews/moderation";

export const reviewStatusAppearance = {
  pending: { label: "Pending", tone: "warning" },
  published: { label: "Published", tone: "success" },
  hidden: { label: "Hidden", tone: "light" },
  deleted: { label: "Deleted", tone: "error" },
} as const satisfies Record<ReviewState, EnumAppearance>;

/** How the row and the inspector draw each moderation action. */
export const reviewActionDisplay = {
  approve: { label: "Approve", Icon: RiCheckLine, tone: "primary" },
  restore: { label: "Restore", Icon: RiEyeLine, tone: "neutral" },
  hide: { label: "Hide", Icon: RiEyeOffLine, tone: "neutral" },
  delete: { label: "Delete", Icon: RiDeleteBinLine, tone: "error" },
} as const satisfies Record<
  ReviewAction,
  { label: string; Icon: RemixiconComponentType; tone: "primary" | "neutral" | "error" }
>;

/** The list row of a review, for moving focus to it. */
export const reviewRowId = (reviewId: string) => `review-${reviewId}`;

/**
 * False for the second half of a double click. A decision puts the next review under the pointer,
 * so that press would decide a review nobody has read.
 */
export const isDeliberateClick = (event: { detail: number }) => event.detail < 2;
