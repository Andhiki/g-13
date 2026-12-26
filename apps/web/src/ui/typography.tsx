import { createElement } from "react";
import type { ComponentPropsWithRef } from "react";
import type { VariantProps } from "tailwind-variants";
import { tv } from "./tv";

export const typographyVariants = tv({
  variants: {
    variant: {
      title: "font-display text-title-h4",
      pageTitle: "font-display text-title-h3 sm:text-title-h2",
      subtitle1: "font-display text-label-lg",
      subtitle2: "font-display text-label-md",
      paragraph: "text-paragraph-sm",
      caption: "text-paragraph-xs",
      code: "font-mono text-paragraph-xs",
      label: "text-label-sm",
      labelSmall: "text-label-xs",
      graphTitle: "font-display text-title-h1 max-[650px]:text-title-h4",
      question: "font-display text-title-h5 sm:text-title-h4",
    },
    weight: {
      medium: "font-medium",
    },
    color: {
      inherit: "",
      strong: "text-text-strong-950",
      muted: "text-text-sub-600",
      soft: "text-text-soft-400",
      danger: "text-error-base",
    },
    wrap: {
      pretty: "text-pretty",
    },
  },
  defaultVariants: { variant: "paragraph", color: "inherit" },
});

type TextElement =
  "h1" | "h2" | "h3" | "h4" | "p" | "span" | "label" | "small" | "strong" | "time" | "dt" | "dd";
type TypographyProps<T extends TextElement> = ComponentPropsWithRef<T> &
  VariantProps<typeof typographyVariants> & { as?: T };

export function Typography<T extends TextElement = "p">({
  as,
  variant,
  weight,
  color,
  wrap,
  className,
  ...props
}: TypographyProps<T>) {
  return createElement(as ?? "p", {
    ...props,
    className: typographyVariants({
      variant,
      weight,
      color,
      wrap,
      className: [as?.startsWith("h") && "font-display", className],
    }),
  });
}
