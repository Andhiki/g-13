import { HalftoneIllustration } from "@/ui/halftone";
import { Typography } from "@/ui/typography";
import { getFirstName } from "../../-client/identity";
import { waitingSummary } from "./waiting-summary";

export function WelcomeBanner({
  name,
  pendingReviews,
  accessRequests,
}: {
  name: string;
  pendingReviews: number;
  accessRequests: number;
}) {
  const firstName = getFirstName(name);
  return (
    <section className="flex items-center gap-4">
      <HalftoneIllustration
        items={[{ glyph: "hand", transform: "rotate(-12 48 50)" }]}
        className="h-14 w-auto shrink-0 overflow-visible sm:h-16"
      />
      <div className="min-w-0 space-y-1">
        <Typography as="h2" variant="title" color="strong">
          Welcome back, {firstName}
        </Typography>
        <Typography color="muted" wrap="pretty">
          {waitingSummary(pendingReviews, accessRequests)}
        </Typography>
      </div>
    </section>
  );
}
