import cloudflare from "@cloudflare/oxlint-config";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [cloudflare],
  env: cloudflare.env,
  ignorePatterns: cloudflare.ignorePatterns,
  // effect-tsgo runs the type check with Effect diagnostics.
  options: { reportUnusedDisableDirectives: "off", typeAware: true, typeCheck: false },
  jsPlugins: ["@shadcn/lint", "./apps/web/scripts/design-system-lint.mjs"],
  settings: {
    shadcn: {
      componentImports: ["^@/ui(/|$)"],
      themeImports: ["^@/ui/"],
      mergeFunctions: ["clsx", "cn", "twMerge"],
      variantFunctions: ["tv", "createTV"],
    },
  },
  rules: {
    // One-line guard clauses are this codebase's style, and the formatter keeps
    // their indentation honest.
    curly: "off",
    // T[] is the codebase style; Array<T> would only churn 474 annotations.
    "typescript/array-type": "off",
    "no-dupe-else-if": "error",
    "no-new": "error",
    "max-nested-callbacks": "error",
    "max-depth": "error",
    "max-lines-per-function": ["error", { max: 200 }],
    // Preset rules that still fail. Each one gets enabled or justified in its own commit.
    "@nkzw/no-instanceof": "off",
    "@nkzw/require-use-effect-arguments": "off",
    eqeqeq: "off",
    "import/consistent-type-specifier-style": "off",
    "import/no-namespace": "off",
    "no-console": "off",
    "no-empty": "off",
    "no-promise-executor-return": "off",
    "object-shorthand": "off",
    "prefer-const": "off",
    "quality/no-array-filter-map": "off",
    "quality/no-chained-type-assertions": "off",
    "quality/no-conditional-empty-object-spread": "off",
    "quality/no-unknown-returns": "off",
    "quality/no-unsafe-dictionary-type": "off",
    "react/button-has-type": "off",
    "react/exhaustive-deps": "off",
    "react/immutability": "off",
    "react/preserve-manual-memoization": "off",
    "react/purity": "off",
    "react/rules-of-hooks": "off",
    "react/set-state-in-effect": "off",
    "typescript/await-thenable": "off",
    "typescript/consistent-type-imports": "off",
    "typescript/no-floating-promises": "off",
    "typescript/no-import-type-side-effects": "off",
    "typescript/no-misused-promises": "off",
    "typescript/no-misused-spread": "off",
    "typescript/no-non-null-assertion": "off",
    "typescript/no-require-imports": "off",
    "typescript/no-unnecessary-type-assertion": "off",
    "typescript/no-unsafe-argument": "off",
    "typescript/no-unsafe-assignment": "off",
    "typescript/no-unsafe-call": "off",
    "typescript/no-unsafe-member-access": "off",
    "typescript/no-unsafe-return": "off",
    "typescript/no-unsafe-type-assertion": "off",
    "typescript/only-throw-error": "off",
    "typescript/unbound-method": "off",
    "typescript/use-unknown-in-catch-callback-variable": "off",
    "unicorn/consistent-function-scoping": "off",
    "unicorn/no-abusive-eslint-disable": "off",
    "unicorn/numeric-separators-style": "off",
    "unicorn/prefer-array-index-of": "off",
    "unicorn/prefer-at": "off",
    "unicorn/prefer-dom-node-append": "off",
    "unicorn/prefer-number-properties": "off",
    "unicorn/prefer-set-has": "off",
    "unicorn/prefer-single-call": "off",
    "unicorn/prefer-string-raw": "off",
    "unicorn/prefer-string-replace-all": "off",
    "unicorn/prefer-structured-clone": "off",
    "unicorn/text-encoding-identifier-case": "off",
  },
  overrides: [
    {
      files: ["apps/web/src/**/*.{ts,tsx}"],
      rules: {
        "design-system/respect-cursor-preference": "error",
        "design-system/require-typography": "error",
        "design-system/require-shared-controls": "error",
        "design-system/no-loading-text": "error",
        "shadcn/no-raw-colors": "error",
        "shadcn/no-unknown-classes": [
          "error",
          { allow: ["cursor-interactive", "nodrag", "nopan"] },
        ],
        "shadcn/require-static-classes": "error",
        "shadcn/no-restyle": [
          "error",
          {
            allow: ["layout", "spacing", "typography", "color", "shape", "motion", "appearance"],
            contracts: [
              {
                pattern: "^Typography$",
                allow: ["layout", "truncate", "tabular-nums", "break-words", "line-clamp"],
              },
              { pattern: "^(ButtonRoot|FancyButtonRoot)$", allow: ["layout"] },
            ],
          },
        ],
      },
    },
    {
      files: ["apps/web/src/ui/**"],
      rules: {
        "shadcn/no-restyle": "off",
        "design-system/require-typography": "off",
        "design-system/require-shared-controls": "off",
      },
    },
    {
      // The preset's TypeScript override re-enables these.
      files: ["**/*.{ts,tsx,mts,cts}"],
      rules: {
        "typescript/no-floating-promises": "off",
        "typescript/only-throw-error": "off",
      },
    },
  ],
});
