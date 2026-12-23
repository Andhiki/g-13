import { defineConfig } from "vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  server: { host: true },
  build: { sourcemap: true },
  environments: {
    client: {
      build: {
        sourcemap: false,
        rolldownOptions: {
          output: {
            codeSplitting: {
              groups: [
                {
                  name: "motion",
                  test: /[\\/]node_modules[\\/](motion|framer-motion|motion-dom|motion-utils)[\\/]/,
                  includeDependenciesRecursively: false,
                },
                {
                  name: "xyflow",
                  test: /[\\/]node_modules[\\/](@xyflow|d3-)[\\/]/,
                  includeDependenciesRecursively: false,
                },
                {
                  name: "effect-schema",
                  test: /[\\/]node_modules[\\/]effect[\\/]/,
                  includeDependenciesRecursively: false,
                },
              ],
            },
          },
        },
      },
    },
  },
  plugins: [
    cloudflare({
      viteEnvironment: { name: "ssr" },
      persistState: process.env.E2E_D1_LOCAL_PATH
        ? { path: process.env.E2E_D1_LOCAL_PATH }
        : undefined,
    }),
    tailwindcss(),
    tanstackStart({
      prerender: {
        enabled: true,
        crawlLinks: true,
        failOnError: false,
        // The curriculum map and roadmap read D1 on each request, so dashboard edits show at once.
        filter: ({ path }) =>
          path !== "/" &&
          !path.startsWith("/roadmap") &&
          !path.includes("?") &&
          !path.startsWith("/dashboard") &&
          !path.startsWith("/resources") &&
          !path.startsWith("/lecturers") &&
          !path.startsWith("/alumni") &&
          !path.startsWith("/api"),
      },
    }),
    react(),
    babel({ presets: [reactCompilerPreset()] }),
  ],
});
