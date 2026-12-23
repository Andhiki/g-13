// Derived styling. See THIRD_PARTY_NOTICES.md.

"use client";

import { forwardRef } from "react";
import type {
  ComponentProps,
  ComponentPropsWithoutRef,
  ElementType,
  HTMLAttributes,
  ReactNode,
} from "react";
import {
  Accordion as AccordionPrimitive,
  AccordionHeader as AccordionHeaderPrimitive,
  AccordionItem as AccordionItemPrimitive,
  AccordionPanel,
  AccordionTrigger as AccordionTriggerPrimitive,
} from "@ui-sdk/react/accordion";
import { RiAddLine, RiSubtractLine } from "@remixicon/react";

// Keep custom typography and color tokens: cn treats both as text colors.
const cn = (...classes: (string | undefined)[]) => classes.filter(Boolean).join(" ");

type AccordionSdkProps = ComponentProps<typeof AccordionPrimitive>;
type AccordionChangeDetails = Parameters<NonNullable<AccordionSdkProps["onValueChange"]>>[1];
type AccordionRootProps = Omit<
  AccordionSdkProps,
  "multiple" | "defaultValue" | "value" | "onValueChange"
> & {
  type?: "single" | "multiple";
  defaultValue?: string | string[];
  value?: string | string[];
  onValueChange?: (value: string | string[], details: AccordionChangeDetails) => void;
};

function AccordionRoot({
  type = "single",
  collapsible = false,
  defaultValue,
  value,
  onValueChange,
  ...props
}: AccordionRootProps) {
  const multiple = type === "multiple";
  const toValues = (next: string | string[] | undefined) => {
    if (next === undefined) return undefined;
    const values = Array.isArray(next) ? next : [next];
    return multiple ? values : values.slice(0, 1);
  };
  const handleValueChange: AccordionSdkProps["onValueChange"] = onValueChange
    ? (next, details) => onValueChange(multiple ? next : (next[0] ?? ""), details)
    : undefined;

  return (
    <AccordionPrimitive
      multiple={multiple}
      collapsible={collapsible}
      defaultValue={toValues(defaultValue)}
      value={toValues(value)}
      onValueChange={handleValueChange}
      {...props}
    />
  );
}

const AccordionItem = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<typeof AccordionItemPrimitive>
>(({ className, ...rest }, forwardedRef) => {
  return (
    <AccordionItemPrimitive
      ref={forwardedRef}
      className={cn(
        "group/accordion flow-root",
        typeof className === "string" ? className : undefined,
      )}
      {...rest}
    />
  );
});
AccordionItem.displayName = "AccordionItem";

const AccordionHeader = forwardRef<
  HTMLHeadingElement,
  ComponentPropsWithoutRef<typeof AccordionHeaderPrimitive>
>(({ className, ...rest }, forwardedRef) => (
  <AccordionHeaderPrimitive
    ref={forwardedRef}
    className={typeof className === "string" ? className : undefined}
    {...rest}
  />
));
AccordionHeader.displayName = "AccordionHeader";

const AccordionTrigger = forwardRef<
  HTMLButtonElement,
  Omit<ComponentPropsWithoutRef<typeof AccordionTriggerPrimitive>, "children"> & {
    children?: ReactNode;
  }
>(({ children, className, ...rest }, forwardedRef) => {
  return (
    <AccordionTriggerPrimitive
      ref={forwardedRef}
      className={cn(
        "flex min-h-11 w-full items-center justify-between gap-3 py-3 text-left text-label-sm text-text-strong-950",
        "rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-base",
        typeof className === "string" ? className : undefined,
      )}
      {...rest}
    >
      {children}
    </AccordionTriggerPrimitive>
  );
});
AccordionTrigger.displayName = "AccordionTrigger";

type AccordionArrowProps = HTMLAttributes<HTMLDivElement> & {
  openIcon?: ElementType;
  closeIcon?: ElementType;
};

// open/close
function AccordionArrow({
  className,
  openIcon: OpenIcon = RiAddLine,
  closeIcon: CloseIcon = RiSubtractLine,
  ...rest
}: AccordionArrowProps) {
  return (
    <>
      <OpenIcon
        className={cn(
          "size-5 text-text-sub-600",
          "transition duration-200 ease-out",
          // hover
          "group-hover/accordion:text-text-strong-950",
          // open
          "group-data-open/accordion:hidden",
          typeof className === "string" ? className : undefined,
        )}
        {...rest}
      />
      <CloseIcon
        className={cn(
          "size-5 text-text-sub-600",
          // close
          "hidden group-data-open/accordion:block",
          className,
        )}
        {...rest}
      />
    </>
  );
}
AccordionArrow.displayName = "AccordionArrow";

const AccordionContent = forwardRef<
  HTMLDivElement,
  Omit<ComponentPropsWithoutRef<typeof AccordionPanel>, "children"> & {
    children?: ReactNode;
  }
>(({ children, className, ...rest }, forwardedRef) => {
  return (
    <AccordionPanel
      ref={forwardedRef}
      className="h-(--accordion-panel-height) overflow-hidden transition-[height] duration-200 ease-out data-starting-style:h-0 data-ending-style:h-0 motion-reduce:transition-none"
      {...rest}
    >
      <div
        className={cn(
          "text-paragraph-sm text-text-sub-600",
          typeof className === "string" ? className : undefined,
        )}
      >
        {children}
      </div>
    </AccordionPanel>
  );
});
AccordionContent.displayName = "AccordionContent";

export const Accordion = {
  Root: AccordionRoot,
  Header: AccordionHeader,
  Item: AccordionItem,
  Trigger: AccordionTrigger,
  Arrow: AccordionArrow,
  Content: AccordionContent,
};
