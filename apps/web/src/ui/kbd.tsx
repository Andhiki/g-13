// Derived styling. See THIRD_PARTY_NOTICES.md.
import type { ComponentProps } from "react";
import { cn } from "./tv";

function Root({ className, children, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "inline-flex h-5 w-fit items-center gap-0.5 whitespace-nowrap rounded bg-bg-weak-50 px-1.5 text-text-sub-600 ring-1 ring-inset ring-stroke-sub-300 max-[650px]:hidden",
        className,
      )}
      {...props}
    >
      <span className="text-subheading-2xs tabular-nums">{children}</span>
    </div>
  );
}

export const Kbd = { Root };
