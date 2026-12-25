// Derived styling. See THIRD_PARTY_NOTICES.md.
import { cloneElement } from "react";
import type { ComponentProps } from "react";
import { cn } from "cn";
import { childElementOf } from "./as-child";

type BreadcrumbProps = ComponentProps<"div"> & { asChild?: boolean };

function renderSlot(
  asChild: boolean | undefined,
  name: string,
  classes: string,
  { children, ...rest }: ComponentProps<"div">,
) {
  if (!asChild) {
    return (
      <div className={classes} {...rest}>
        {children}
      </div>
    );
  }
  const child = childElementOf(children, name);
  return cloneElement(child, {
    ...rest,
    className: cn(
      classes,
      typeof child.props.className === "string" ? child.props.className : undefined,
    ),
  });
}

function Root({ asChild, className, ...props }: BreadcrumbProps) {
  return renderSlot(asChild, "Breadcrumb.Root", cn("flex flex-wrap gap-1.5", className), props);
}

function Item({ asChild, active, className, ...props }: BreadcrumbProps & { active?: boolean }) {
  return renderSlot(
    asChild,
    "Breadcrumb.Item",
    cn(
      "flex items-center gap-1.5 transition-colors duration-200 ease-out text-label-sm text-text-sub-600",
      active
        ? "text-text-strong-950"
        : "underline decoration-transparent hover:text-text-strong-950 hover:decoration-current",
      className,
    ),
    props,
  );
}

function ArrowIcon({ asChild, className, ...props }: BreadcrumbProps) {
  return renderSlot(
    asChild,
    "Breadcrumb.ArrowIcon",
    cn("flex size-5 select-none items-center justify-center text-text-disabled-300", className),
    props,
  );
}

export const Breadcrumb = { Root, Item, ArrowIcon };
