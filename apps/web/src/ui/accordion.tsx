// Derived styling. See THIRD_PARTY_NOTICES.md.
import type { ComponentProps, ElementType, HTMLAttributes, ReactNode } from "react";
import {
  Accordion as AccordionPrimitive,
  AccordionHeader as AccordionHeaderPrimitive,
  AccordionItem as AccordionItemPrimitive,
  AccordionPanel,
  AccordionTrigger as AccordionTriggerPrimitive,
} from "@ui-sdk/react/accordion";
import { RiAddLine, RiSubtractLine } from "@remixicon/react";
import { cn } from "./tv";

function AccordionRoot({
  type: _type,
  defaultValue,
  ...props
}: Omit<ComponentProps<typeof AccordionPrimitive>, "multiple" | "defaultValue"> & {
  type?: "single";
  defaultValue?: string;
}) {
  return (
    <AccordionPrimitive
      defaultValue={defaultValue !== undefined ? [defaultValue] : undefined}
      {...props}
    />
  );
}

function AccordionItem({ className, ...rest }: ComponentProps<typeof AccordionItemPrimitive>) {
  return (
    <AccordionItemPrimitive
      className={cn(
        "group/accordion flow-root",
        typeof className === "string" ? className : undefined,
      )}
      {...rest}
    />
  );
}

function AccordionTrigger({
  children,
  className,
  ...rest
}: Omit<ComponentProps<typeof AccordionTriggerPrimitive>, "children"> & {
  children?: ReactNode;
}) {
  return (
    <AccordionTriggerPrimitive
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
}

type AccordionArrowProps = HTMLAttributes<HTMLDivElement> & {
  openIcon?: ElementType;
  closeIcon?: ElementType;
};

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
          "size-5 text-text-sub-600 transition duration-200 ease-out group-hover/accordion:text-text-strong-950 group-data-open/accordion:hidden",
          className,
        )}
        {...rest}
      />
      <CloseIcon
        className={cn("size-5 text-text-sub-600 hidden group-data-open/accordion:block", className)}
        {...rest}
      />
    </>
  );
}

function AccordionContent({
  children,
  className,
  ...rest
}: Omit<ComponentProps<typeof AccordionPanel>, "children"> & {
  children?: ReactNode;
}) {
  return (
    <AccordionPanel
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
}

export const Accordion = {
  Root: AccordionRoot,
  Header: AccordionHeaderPrimitive,
  Item: AccordionItem,
  Trigger: AccordionTrigger,
  Arrow: AccordionArrow,
  Content: AccordionContent,
};
