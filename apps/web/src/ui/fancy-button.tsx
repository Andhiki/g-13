// Derived styling. See THIRD_PARTY_NOTICES.md.
import type { VariantProps } from "tailwind-variants";
import { ActionButton } from "./button-spinner";
import type { ActionButtonBaseProps } from "./button-spinner";
import { tv } from "./tv";

const fancyButton = tv({
  base: [
    "group relative inline-flex items-center justify-center whitespace-nowrap outline-none",
    "transition-[color,background-color,box-shadow] duration-200 ease-out focus:outline-none focus-visible:outline-solid",
    "bg-primary-base text-static-white dark:text-static-black shadow-fancy-buttons-primary focus-visible:outline-primary-base",
    "disabled:pointer-events-none disabled:text-text-disabled-300",
    "disabled:bg-bg-weak-50 disabled:bg-none disabled:shadow-none disabled:before:hidden disabled:after:hidden",
    "before:pointer-events-none before:absolute before:inset-0 before:z-10 before:rounded-[inherit]",
    "before:bg-linear-to-b before:p-px before:from-static-white/[.12] before:to-transparent",
    "before:[mask-clip:content-box,border-box] before:[mask-composite:exclude] before:[mask-image:linear-gradient(#fff_0_0),linear-gradient(#fff_0_0)]",
    "after:absolute after:inset-0 after:rounded-[inherit] after:bg-linear-to-b after:from-static-white after:to-transparent",
    "after:pointer-events-none after:opacity-[.16] after:transition-opacity after:duration-200 after:ease-out hover:after:opacity-[.24]",
  ],
  variants: {
    size: {
      medium:
        "h-10 gap-3 rounded-10 px-3.5 text-label-sm focus-visible:outline-2 focus-visible:outline-offset-2",
      small:
        "h-9 gap-2.5 rounded-lg px-3 text-label-sm focus-visible:outline-2 focus-visible:outline-offset-1",
      xsmall:
        "h-8 gap-2 rounded-lg px-3 text-label-sm focus-visible:outline-[1.5px] focus-visible:outline-offset-1",
      xxsmall:
        "h-7 gap-1.5 rounded-lg px-2.5 text-label-xs focus-visible:outline-[1.5px] focus-visible:outline-offset-0",
    },
    compact: { true: "" },
  },
  compoundVariants: [
    { size: "small", compact: true, class: "gap-1.5 text-label-xs" },
    { size: "medium", compact: true, class: "gap-2 px-3" },
  ],
  defaultVariants: { size: "medium" },
});

type FancyButtonProps = ActionButtonBaseProps & VariantProps<typeof fancyButton>;

function FancyButtonRoot({ size, compact, className, ...props }: FancyButtonProps) {
  return (
    <ActionButton
      asChildName="FancyButton.Root"
      classes={fancyButton({ size, compact, className })}
      spinnerSize={size === "xxsmall" || size === "xsmall" ? "sm" : "md"}
      {...props}
    />
  );
}

export const FancyButton = { Root: FancyButtonRoot };
