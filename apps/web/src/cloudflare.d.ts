/// <reference types="@cloudflare/workers-types" />

declare module "cloudflare:workers" {
  export const env: {
    SELF: { fetch: typeof globalThis.fetch };
  };
}
