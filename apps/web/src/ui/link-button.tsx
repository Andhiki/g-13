// Derived styling. See THIRD_PARTY_NOTICES.md.
import type { ComponentProps, MouseEvent, MouseEventHandler } from "react";
import { Button } from "@ui-sdk/react/button";
import type { VariantProps } from "tailwind-variants";
import { asChildRender } from "./as-child";
import { tv } from "./tv";

const linkButtonVariants = tv({
  base: [
    "group inline-flex items-center justify-center whitespace-nowrap",
    "transition duration-200 ease-out underline decoration-transparent underline-offset-[3px]",
    "hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary-base",
    "disabled:pointer-events-none disabled:text-text-disabled-300 disabled:no-underline",
  ],
  variants: {
    variant: {
      gray: "text-text-sub-600 focus-visible:text-text-strong-950",
      black: "text-text-strong-950",
      primary: "text-primary-base hover:text-primary-darker",
    },
    size: {
      medium: "h-5 gap-1 text-label-sm",
      small: "h-4 gap-1 text-label-xs",
    },
    underline: { true: "decoration-current" },
  },
  defaultVariants: { variant: "gray", size: "medium" },
});

function Root({
  asChild,
  variant,
  size,
  underline,
  className,
  children,
  onClick,
  type,
  ...props
}: Omit<ComponentProps<"button">, "onClick"> &
  VariantProps<typeof linkButtonVariants> & {
    asChild?: boolean;
    // With asChild the click lands on the child element, not necessarily a button.
    onClick?: MouseEventHandler<HTMLElement>;
  }) {
  return (
    <Button
      className={linkButtonVariants({ variant, size, underline, className })}
      type={asChild ? type : (type ?? "button")}
      onClick={onClick ? (event: MouseEvent<HTMLElement>) => onClick(event) : undefined}
      {...props}
      {...asChildRender(asChild, children, "LinkButton.Root")}
    />
  );
}

export const LinkButton = { Root };
