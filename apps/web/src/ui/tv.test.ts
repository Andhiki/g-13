import { expect, test } from "bun:test";
import { buttonVariants } from "./button";
import { typographyVariants } from "./typography-variants";

const sizes = (classes: string | undefined) =>
  (classes ?? "").split(" ").filter((name) => /^text-(title|label|paragraph)-/.test(name));

test("design-system text sizes replace each other across components", () => {
  // Alternate components on purpose: they once used separate merge configs.
  for (let i = 0; i < 3; i++) {
    expect(sizes(typographyVariants({ variant: "caption", className: "text-label-sm" }))).toEqual([
      "text-label-sm",
    ]);
    expect(sizes(buttonVariants({ size: "medium", className: "text-label-xs" }))).toEqual([
      "text-label-xs",
    ]);
    expect(sizes(typographyVariants({ variant: "title", className: "text-paragraph-xs" }))).toEqual(
      ["text-paragraph-xs"],
    );
  }
});

test("non-size text utilities are kept next to sizes", () => {
  const classes = typographyVariants({ variant: "label", color: "muted" }) ?? "";
  expect(classes).toContain("text-label-sm");
  expect(classes).toContain("text-text-sub-600");
});
