import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ["src/**/*.oracle.ts"],
    globalSetup: ["src/test/oracle-catalog.setup.ts"],
  },
});
