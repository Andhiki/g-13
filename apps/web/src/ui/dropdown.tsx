// Derived styling. See THIRD_PARTY_NOTICES.md.
import {
  Menu,
  MenuContent as MenuContentPrimitive,
  MenuItem as MenuItemPrimitive,
  MenuSeparator as MenuSeparatorPrimitive,
  MenuTrigger as MenuTriggerPrimitive,
} from "@ui-sdk/react/menu";
import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";
import { asChildRender } from "./as-child";

type AsChildProps = { asChild?: boolean; children?: ReactNode };

function Trigger({
  asChild,
  children,
  ...props
}: Omit<ComponentProps<typeof MenuTriggerPrimitive>, "children"> & AsChildProps) {
  return (
    <MenuTriggerPrimitive {...props} {...asChildRender(asChild, children, "Dropdown.Trigger")} />
  );
}

function Content({
  className,
  sideOffset = 8,
  ...props
}: ComponentProps<typeof MenuContentPrimitive>) {
  return (
    <MenuContentPrimitive
      className={cn(
        "z-50 flex w-max flex-col gap-1 overflow-hidden rounded-2xl bg-bg-white-0 p-2 shadow-regular-md ring-1 ring-inset ring-stroke-soft-200 data-[side=bottom]:origin-top data-[side=left]:origin-right data-[side=right]:origin-left data-[side=top]:origin-bottom data-starting-style:animate-in data-starting-style:fade-in-0 data-ending-style:animate-out data-ending-style:fade-out-0 data-ending-style:zoom-out-95 data-starting-style:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
        typeof className === "string" ? className : undefined,
      )}
      sideOffset={sideOffset}
      {...props}
    />
  );
}

function Item({
  asChild,
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof MenuItemPrimitive>, "children"> & AsChildProps) {
  return (
    <MenuItemPrimitive
      className={cn(
        "group/item relative flex cursor-[var(--interactive-cursor)] select-none items-center gap-2 rounded-lg p-2 text-xs font-medium text-text-strong-950 outline-none transition-colors duration-200 ease-out data-highlighted:bg-bg-weak-50 data-disabled:text-text-disabled-300",
        typeof className === "string" ? className : undefined,
      )}
      {...props}
      {...asChildRender(asChild, children, "Dropdown.Item")}
    />
  );
}

function Separator({ className, ...props }: ComponentProps<typeof MenuSeparatorPrimitive>) {
  return (
    <MenuSeparatorPrimitive
      className={cn(
        "my-1 h-px bg-stroke-soft-200",
        typeof className === "string" ? className : undefined,
      )}
      {...props}
    />
  );
}

export const Dropdown = {
  Root: Menu,
  Trigger,
  Content,
  Item,
  Separator,
};
