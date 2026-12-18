import { RiCheckLine, RiDeleteBinLine, RiEyeLine, RiEyeOffLine } from "@remixicon/react";
import type { RemixiconComponentType } from "@remixicon/react";
import type { ReviewAction } from "@/server/reviews/moderation";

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
