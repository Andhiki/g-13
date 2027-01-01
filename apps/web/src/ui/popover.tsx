// Derived styling. See THIRD_PARTY_NOTICES.md.
import {
  Popover as PopoverPrimitive,
  PopoverContent as PopoverContentPrimitive,
  PopoverTrigger as PopoverTriggerPrimitive,
} from "@ui-sdk/react/popover";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "./tv";
import { asChildRender } from "./as-child";

function PopoverTrigger({
  asChild,
  children,
  ...props
}: Omit<ComponentProps<typeof PopoverTriggerPrimitive>, "children"> & {
  asChild?: boolean;
  children?: ReactNode;
}) {
  return (
    <PopoverTriggerPrimitive {...props} {...asChildRender(asChild, children, "Popover.Trigger")} />
  );
}

function PopoverContent({
  children,
  className,
  align = "center",
  sideOffset = 12,
  collisionPadding = 12,
  ...rest
}: Omit<ComponentProps<typeof PopoverContentPrimitive>, "children"> & {
  children?: ReactNode;
}) {
  return (
    <PopoverContentPrimitive
      align={align}
      sideOffset={sideOffset}
      collisionPadding={collisionPadding}
      className={cn(
        "w-max rounded-2xl bg-bg-white-0 p-5 shadow-regular-md ring-1 ring-inset ring-stroke-soft-200",
        "z-50",
        "origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-out data-starting-style:opacity-0 data-starting-style:scale-95 data-ending-style:opacity-0 data-ending-style:scale-95 motion-reduce:transition-none",
        typeof className === "string" ? className : undefined,
      )}
      {...rest}
    >
      {children}
    </PopoverContentPrimitive>
  );
}

export const Popover = {
  Root: PopoverPrimitive,
  Trigger: PopoverTrigger,
  Content: PopoverContent,
};
