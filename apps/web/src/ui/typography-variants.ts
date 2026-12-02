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
      inherit: "",
      medium: "font-medium",
      semibold: "font-semibold",
      bold: "font-bold",
    },
    color: {
      inherit: "",
      strong: "text-text-strong-950",
      muted: "text-text-sub-600",
      soft: "text-text-soft-400",
      brand: "text-primary-base",
      danger: "text-error-base",
    },
    wrap: {
      inherit: "",
      pretty: "text-pretty",
      balance: "text-balance",
    },
  },
  defaultVariants: { variant: "paragraph", weight: "inherit", color: "inherit", wrap: "inherit" },
});
