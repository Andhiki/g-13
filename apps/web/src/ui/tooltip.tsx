// Derived styling. See THIRD_PARTY_NOTICES.md.
import {
  Tooltip as TooltipPrimitive,
  TooltipArrow,
  TooltipContent as TooltipContentPrimitive,
  TooltipTrigger as TooltipTriggerPrimitive,
} from "@ui-sdk/react/tooltip";
import type { ComponentProps, ReactNode } from "react";
import type { VariantProps } from "tailwind-variants";
import { asChildRender } from "./as-child";
import { tv } from "./tv";

const tooltipVariants = tv({
  slots: {
    content: [
      "z-50 bg-bg-strong-950 text-text-white-0 shadow-tooltip",
      "data-starting-style:animate-in data-starting-style:fade-in-0 data-starting-style:zoom-in-95 data-ending-style:animate-out data-ending-style:fade-out-0 data-ending-style:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
    ],
    arrow:
      "-translate-y-1/2 -rotate-45 border border-stroke-strong-950 bg-bg-strong-950 [clip-path:polygon(0_100%,0_0,100%_100%)]",
  },
  variants: {
    size: {
      xsmall: {
        content: "rounded px-1.5 py-0.5 text-paragraph-xs",
        arrow: "size-1.5 rounded-bl-sm",
      },
    },
  },
  defaultVariants: { size: "xsmall" },
});

function Trigger({
  asChild,
  children,
  ...props
}: Omit<ComponentProps<typeof TooltipTriggerPrimitive>, "children"> & {
  asChild?: boolean;
  children?: ReactNode;
}) {
  return (
    <TooltipTriggerPrimitive {...props} {...asChildRender(asChild, children, "Tooltip.Trigger")} />
  );
}

function Content({
  size,
  className,
  children,
  sideOffset = 4,
  ...rest
}: Omit<ComponentProps<typeof TooltipContentPrimitive>, "className" | "children"> &
  VariantProps<typeof tooltipVariants> & {
    className?: string;
    children?: ReactNode;
  }) {
  const { content, arrow } = tooltipVariants({ size });
  return (
    <TooltipContentPrimitive
      sideOffset={sideOffset}
      className={content({ class: className })}
      {...rest}
    >
      {children}
      <TooltipArrow className={arrow()} />
    </TooltipContentPrimitive>
  );
}

export const Tooltip = {
  Root: TooltipPrimitive,
  Trigger,
  Content,
};
