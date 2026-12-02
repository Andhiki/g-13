import { createTV } from "tailwind-variants";

/**
 * The design system's text sizes (`text-title-h4`, `text-label-sm`, `text-paragraph-xs`, …)
 * are font sizes, so a later one replaces an earlier one instead of both being kept.
 */
const twMergeConfig = {
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            (value: string) =>
              /^(title-h[1-6]|label-(2xs|xs|sm|md|lg|xl)|paragraph-(xs|sm|md|lg|xl))$/.test(value),
          ],
        },
      ],
    },
  },
};

/**
 * The app's only tailwind-variants factory. tailwind-variants keeps one shared merger and
 * rebuilds it whenever a call passes a different `twMergeConfig`, so components with their
 * own configs rebuilt it over and over while rendering. Use this `tv`, never pass a config.
 */
export const tv = createTV({ twMergeConfig });
