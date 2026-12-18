import "react";

declare module "react" {
  // Inline styles may set CSS custom properties, such as `--course-details-width`.
  interface CSSProperties {
    [property: `--${string}`]: string | number | undefined;
  }
}
