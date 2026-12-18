// Derived styling. See THIRD_PARTY_NOTICES.md.

import {
  Popover as PopoverPrimitive,
  PopoverArrow,
  PopoverClose as PopoverClosePrimitive,
  PopoverContent as PopoverContentPrimitive,
  PopoverTrigger as PopoverTriggerPrimitive,
} from "@ui-sdk/react/popover";
import { Children, forwardRef, isValidElement } from "react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "cn";

type AsChildProps = { asChild?: boolean; children?: ReactNode };

function childElementOf(children: ReactNode, name: string) {
  const nodes = Children.toArray(children);
  const [node] = nodes;
  if (nodes.length !== 1 || !isValidElement<Record<string, unknown>>(node)) {
    throw new Error(`${name} with asChild takes exactly one child element.`);
  }
  return node;
}

const PopoverTrigger = forwardRef<
  HTMLButtonElement,
  ComponentPropsWithoutRef<typeof PopoverTriggerPrimitive> & AsChildProps
>(({ asChild, children, ...props }, forwardedRef) => (
  <PopoverTriggerPrimitive
    ref={forwardedRef}
    render={asChild ? childElementOf(children, "Popover.Trigger") : undefined}
    {...props}
  >
    {asChild ? undefined : children}
  </PopoverTriggerPrimitive>
));
PopoverTrigger.displayName = "PopoverTrigger";

const PopoverContent = forwardRef<
  HTMLDivElement,
  Omit<ComponentPropsWithoutRef<typeof PopoverContentPrimitive>, "children"> & {
    children?: ReactNode;
    showArrow?: boolean;
    unstyled?: boolean;
  }
>(
  (
    {
      children,
      className,
      align = "center",
      sideOffset = 12,
      collisionPadding = 12,
      arrowPadding = 12,
      showArrow = true,
      unstyled,
      ...rest
    },
    forwardedRef,
  ) => {
    return (
      <PopoverContentPrimitive
        ref={forwardedRef}
        align={align}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        arrowPadding={arrowPadding}
        className={cn(
          !unstyled &&
            "w-max rounded-2xl bg-bg-white-0 p-5 shadow-regular-md ring-1 ring-inset ring-stroke-soft-200",
          "z-50",
          "origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-out data-starting-style:opacity-0 data-starting-style:scale-95 data-ending-style:opacity-0 data-ending-style:scale-95 motion-reduce:transition-none",
          typeof className === "string" ? className : undefined,
        )}
        {...rest}
      >
        {children}
        {showArrow && (
          <PopoverArrow className="size-[11px] -translate-y-[calc(50%+1px)] -rotate-45 rounded-bl-[3px] border border-stroke-soft-200 bg-bg-white-0 [clip-path:polygon(0_100%,0_0,100%_100%)]" />
        )}
      </PopoverContentPrimitive>
    );
  },
);
PopoverContent.displayName = "PopoverContent";

const PopoverClose = forwardRef<
  HTMLButtonElement,
  ComponentPropsWithoutRef<typeof PopoverClosePrimitive> & {
    unstyled?: boolean;
  }
>(({ className, unstyled, ...rest }, forwardedRef) => (
  <PopoverClosePrimitive
    ref={forwardedRef}
    className={cn(
      !unstyled && "absolute right-4 top-4",
      typeof className === "string" ? className : undefined,
    )}
    {...rest}
  />
));
PopoverClose.displayName = "PopoverClose";

export const Popover = {
  Root: PopoverPrimitive,
  Trigger: PopoverTrigger,
  Content: PopoverContent,
  Close: PopoverClose,
};
