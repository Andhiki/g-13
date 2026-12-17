import cloudflare from "@cloudflare/oxlint-config";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [cloudflare],
  env: cloudflare.env,
  ignorePatterns: [...cloudflare.ignorePatterns, "**/routeTree.gen.ts"],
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
    // Cloudflare workers types redeclare Element.append for HTMLRewriter, so the
    // DOM append() this rule asks for does not type-check in apps/web.
    "unicorn/prefer-dom-node-append": "off",
    // The remaining findIndex calls compare against wider types (dnd-kit ids,
    // document.activeElement) that indexOf would not accept without assertions.
    "unicorn/prefer-array-index-of": "off",
    // DOM element and Error narrowing use instanceof, and no value here crosses
    // realms.
    "@nkzw/no-instanceof": "off",
    // Compound UI primitives (Accordion.Root), CommonJS interop and test spies
    // use namespace imports.
    "import/no-namespace": "off",
    // Record<string, unknown> marks values that really are open: i18n
    // interpolation values, router search input before validation, and prop bags.
    "quality/no-unsafe-dictionary-type": "off",
    // unknown returns here mean the caller ignores the result (callbacks, span
    // setters), not unparsed data.
    "quality/no-unknown-returns": "off",
    // The arrays are small; iterator-helper chains would cost readability for no
    // measurable gain.
    "quality/no-array-filter-map": "off",
    // React Compiler is not in use; this flags ref and DOM writes inside event
    // handlers and effects, which are fine without it.
    "react/immutability": "off",
    // React Compiler is not in use, so there is no compiler memoization to
    // preserve.
    "react/preserve-manual-memoization": "off",
    // Off until apps/web's type setup is fixed: @cloudflare/workers-types declares
    // `var process: any`, which shadows Node's types, so every process.env read is
    // any. The remaining assertions are in UI primitives and test doubles.
    "typescript/no-unsafe-argument": "off",
    "typescript/no-unsafe-assignment": "off",
    "typescript/no-unsafe-call": "off",
    "typescript/no-unsafe-member-access": "off",
    "typescript/no-unsafe-return": "off",
    "typescript/no-unsafe-type-assertion": "off",
    "no-dupe-else-if": "error",
    "no-new": "error",
    "max-nested-callbacks": "error",
    "max-depth": "error",
    "max-lines-per-function": ["error", { max: 200 }],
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
      // TanStack Router control flow throws redirect() and notFound() results.
      files: ["apps/web/src/routes/**"],
      rules: { "typescript/only-throw-error": "off" },
    },
    {
      // bun-types declares `.rejects`/`.resolves` matchers as void, but they return
      // promises that must be awaited.
      files: ["**/*.test.{ts,tsx}"],
      rules: { "typescript/await-thenable": "off" },
    },
    {
      // Server code has no React; Effect services expose a static `use`.
      files: ["apps/web/src/server/**"],
      rules: { "react/rules-of-hooks": "off" },
    },
    {
      // React event handlers may be async; they catch their own rejections.
      files: ["**/*.tsx"],
      rules: {
        "typescript/no-misused-promises": ["error", { checksVoidReturn: { attributes: false } }],
      },
    },
    {
      // CLI scripts print results, and server logs go to Workers Logs.
      files: ["apps/web/scripts/**", "apps/web/src/server/**", "apps/web/src/worker.ts"],
      rules: { "no-console": "off" },
    },
    {
      // Test helpers stay next to the one test that uses them.
      files: ["**/*.test.{ts,tsx}"],
      rules: { "unicorn/consistent-function-scoping": "off" },
    },
    {
      // Test doubles stand in for platform types they cannot construct.
      files: ["apps/web/src/test/**"],
      rules: { "quality/no-chained-type-assertions": "off" },
    },
  ],
});
