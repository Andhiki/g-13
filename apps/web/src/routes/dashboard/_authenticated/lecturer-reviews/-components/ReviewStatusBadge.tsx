import { Badge } from "@/ui/badge";
import type { ReviewState } from "@/server/reviews/moderation";

const badges = {
  pending: { label: "Pending", variant: "warning" },
  published: { label: "Published", variant: "success" },
  hidden: { label: "Hidden", variant: "light" },
  deleted: { label: "Deleted", variant: "error" },
} as const satisfies Record<
  ReviewState,
  { label: string; variant: "warning" | "success" | "light" | "error" }
>;

export function ReviewStatusBadge({ state }: { state: ReviewState }) {
  return (
    <Badge.Root size="medium" variant={badges[state].variant} className="shrink-0">
      {badges[state].label}
    </Badge.Root>
  );
}
