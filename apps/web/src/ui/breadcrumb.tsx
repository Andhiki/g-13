// Derived styling. See THIRD_PARTY_NOTICES.md.
import { cloneElement } from "react";
import type { ComponentProps } from "react";
import { cn } from "./tv";
import { childElementOf } from "./as-child";

function renderSlot(
  name: string,
  classes: string | undefined,
  { children, ...rest }: ComponentProps<"div">,
) {
  const child = childElementOf(children, name);
  return cloneElement(child, {
    ...rest,
    className: cn(
      classes,
      typeof child.props.className === "string" ? child.props.className : undefined,
    ),
  });
}

function Root({ className, ...props }: ComponentProps<"div">) {
  return renderSlot("Breadcrumb.Root", cn("flex flex-wrap gap-1.5", className), props);
}

function Item({ active, className, ...props }: ComponentProps<"div"> & { active?: boolean }) {
  return renderSlot(
    "Breadcrumb.Item",
    cn(
      "flex items-center gap-1.5 transition-colors duration-200 ease-out text-text-sub-600",
      active
        ? "text-text-strong-950"
        : "underline decoration-transparent hover:text-text-strong-950 hover:decoration-current",
      className,
    ),
    props,
  );
}

function ArrowIcon({ className, ...props }: ComponentProps<"div">) {
  return renderSlot(
    "Breadcrumb.ArrowIcon",
    cn("flex size-5 select-none items-center justify-center text-text-disabled-300", className),
    props,
  );
}

export const Breadcrumb = { Root, Item, ArrowIcon };
