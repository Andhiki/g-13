import type { ComponentProps } from "react";
import { cn } from "./tv";

/** A pulsing placeholder bar; size and shape it with layout classes to match the content it stands in for. */
export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse rounded bg-bg-soft-200/80 motion-reduce:animate-none",
        className,
      )}
      {...props}
    />
  );
}
