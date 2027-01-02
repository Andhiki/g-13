import { RiErrorWarningFill } from "@remixicon/react";
import { Button } from "@/ui/button";
import { Typography } from "@/ui/typography";

export function LoadFailure({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <RiErrorWarningFill aria-hidden="true" className="size-4 shrink-0 text-error-base" />
      <Typography role="alert" variant="caption" color="danger">
        {message}
      </Typography>
      <Button.Root
        size="xxsmall"
        variant="neutral"
        mode="stroke"
        className="shrink-0"
        onClick={onRetry}
      >
        Try again
      </Button.Root>
    </div>
  );
}
