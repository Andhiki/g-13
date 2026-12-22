import { createElement } from "react";
import type { ComponentPropsWithRef } from "react";
import type { VariantProps } from "tailwind-variants";
import { typographyVariants } from "./typography-variants";

type TextElement =
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "h5"
  | "h6"
  | "p"
  | "span"
  | "label"
  | "small"
  | "strong"
  | "time"
  | "dt"
  | "dd";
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
