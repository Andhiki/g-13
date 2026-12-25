// Derived styling. See THIRD_PARTY_NOTICES.md.
import type { VariantProps } from "tailwind-variants";
import { ActionButton } from "./button-spinner";
import type { ActionButtonBaseProps } from "./button-spinner";
import { tv } from "./tv";

export const buttonVariants = tv({
  base: [
    "group relative inline-flex items-center justify-center whitespace-nowrap outline-none",
    "transition duration-200 ease-out focus:outline-none focus-visible:outline-solid",
    "disabled:pointer-events-none disabled:bg-bg-weak-50 disabled:text-text-disabled-300 disabled:ring-transparent",
    "pointer-coarse:before:absolute pointer-coarse:before:top-1/2 pointer-coarse:before:left-1/2 pointer-coarse:before:size-full pointer-coarse:before:min-h-11 pointer-coarse:before:min-w-11 pointer-coarse:before:-translate-x-1/2 pointer-coarse:before:-translate-y-1/2 pointer-coarse:before:content-['']",
  ],
  variants: {
    variant: {
      primary: "focus-visible:outline-primary-base",
      neutral: "focus-visible:outline-stroke-strong-950/60",
      "neutral-inverse": "focus-visible:outline-stroke-strong-950/60",
      error: "focus-visible:outline-error-base",
      link: "focus-visible:outline-stroke-strong-950/60",
      nav: "focus-visible:outline-stroke-strong-950/60",
    },
    mode: {
      filled: "",
      stroke: "ring-1 ring-inset",
      lighter: "ring-1 ring-inset",
      ghost: "ring-1 ring-inset",
    },
    size: {
      medium:
        "h-10 gap-3 rounded-10 px-3.5 text-label-sm focus-visible:outline-2 focus-visible:outline-offset-2",
      small:
        "h-9 gap-3 rounded-lg px-3 text-label-sm focus-visible:outline-2 focus-visible:outline-offset-1",
      xsmall:
        "h-8 gap-2.5 rounded-lg px-2.5 text-label-sm focus-visible:outline-[1.5px] focus-visible:outline-offset-1",
      xxsmall:
        "h-7 gap-2.5 rounded-lg px-2 text-label-xs focus-visible:outline-[1.5px] focus-visible:outline-offset-0",
    },
    iconOnly: { true: "" },
    compact: { true: "" },
    active: { true: "" },
    wide: { true: "" },
    steady: { true: "" },
  },
  compoundVariants: [
    {
      variant: "primary",
      mode: "filled",
      // The dark themes use a light primary color, which needs dark text.
      class:
        "bg-primary-base text-static-white hover:bg-primary-darker dark:text-static-black dark:hover:bg-primary-base/85",
    },
    {
      variant: "primary",
      mode: "stroke",
      class:
        "bg-bg-white-0 text-primary-base ring-primary-base hover:bg-primary-alpha-10 hover:ring-transparent",
    },
    {
      variant: "primary",
      mode: "lighter",
      class:
        "bg-primary-alpha-10 text-primary-base ring-transparent hover:bg-bg-white-0 hover:ring-primary-base",
    },
    {
      variant: "primary",
      mode: "ghost",
      class: "bg-transparent text-primary-base ring-transparent hover:bg-primary-alpha-10",
    },
    {
      variant: "neutral",
      mode: "filled",
      class: "bg-bg-strong-950 text-text-white-0 hover:bg-bg-surface-800",
    },
    {
      variant: "neutral-inverse",
      mode: "filled",
      class: "bg-static-white text-static-black hover:bg-neutral-100",
    },
    {
      variant: "neutral",
      mode: "stroke",
      class:
        "bg-bg-white-0 text-text-sub-600 shadow-regular-xs ring-stroke-soft-200 hover:bg-bg-weak-50 hover:text-text-strong-950 hover:shadow-none hover:ring-transparent focus-visible:text-text-strong-950 focus-visible:ring-stroke-strong-950",
    },
    {
      variant: "neutral",
      mode: "lighter",
      class:
        "bg-bg-weak-50 text-text-sub-600 ring-transparent hover:bg-bg-white-0 hover:text-text-strong-950 hover:shadow-regular-xs hover:ring-stroke-soft-200 focus-visible:bg-bg-white-0 focus-visible:text-text-strong-950",
    },
    {
      variant: "neutral",
      mode: "ghost",
      class:
        "bg-transparent text-text-sub-600 ring-transparent hover:bg-bg-weak-50 hover:text-text-strong-950 focus-visible:text-text-strong-950",
    },
    {
      variant: "error",
      mode: "filled",
      class: "bg-error-base text-static-white hover:bg-red-700",
    },
    {
      variant: "error",
      mode: "stroke",
      class:
        "bg-bg-white-0 text-error-base ring-error-base hover:bg-red-alpha-10 hover:ring-transparent",
    },
    {
      variant: "error",
      mode: "lighter",
      class:
        "bg-red-alpha-10 text-error-base ring-transparent hover:bg-bg-white-0 hover:ring-error-base",
    },
    {
      variant: "error",
      mode: "ghost",
      class: "bg-transparent text-error-dark ring-transparent hover:bg-red-alpha-10",
    },
    {
      variant: "link",
      class:
        "bg-transparent p-0 h-auto ring-transparent truncate rounded-sm text-text-strong-950 hover:underline pointer-coarse:before:hidden",
    },
    {
      variant: "nav",
      class:
        "bg-transparent ring-transparent gap-1.5 rounded-lg px-2 text-label-xs text-text-strong-950 hover:bg-bg-soft-200/60 data-open:bg-bg-soft-200",
    },
    { size: "medium", iconOnly: true, class: "size-10 p-0" },
    { size: "xsmall", iconOnly: true, class: "size-8 p-0" },
    { size: "xxsmall", iconOnly: true, class: "size-7 p-0" },
    { size: "small", compact: true, class: "gap-1.5 text-label-xs" },
    { size: "xxsmall", compact: true, class: "gap-1" },
    { size: "medium", compact: true, class: "gap-2" },
    { size: "xsmall", compact: true, class: "gap-1.5 px-2" },
    { size: "xsmall", wide: true, class: "px-3" },
    {
      variant: "neutral",
      mode: "ghost",
      active: true,
      class: "bg-bg-soft-200 text-text-strong-950",
    },
    {
      variant: "neutral",
      mode: "ghost",
      steady: true,
      class: "disabled:text-text-sub-600",
    },
  ],
  defaultVariants: { variant: "primary", mode: "filled", size: "medium" },
});

type ButtonProps = ActionButtonBaseProps & VariantProps<typeof buttonVariants>;

function ButtonRoot({
  className,
  variant,
  mode,
  size,
  iconOnly,
  compact,
  active,
  wide,
  steady,
  ...props
}: ButtonProps) {
  return (
    <ActionButton
      asChildName="Button.Root"
      classes={buttonVariants({
        variant,
        mode,
        size,
        iconOnly,
        compact,
        active,
        wide,
        steady,
        className,
      })}
      spinnerSize={size === "xxsmall" || size === "xsmall" ? "sm" : "md"}
      {...props}
    />
  );
}

export const Button = { Root: ButtonRoot };
