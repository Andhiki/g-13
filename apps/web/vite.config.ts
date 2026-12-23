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
  environments: { client: { build: { sourcemap: false } } },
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
        // Dynamic SSR is required for `/exam?course=<slug>` per-course metadata, `/faq` locale
        // cookies, HTTP `Link` discovery headers, and fresh D1 reads on curriculum/directory pages.
        enabled: false,
        autoSubfolderIndex: false,
        crawlLinks: true,
        failOnError: false,
        filter: ({ path }) =>
          path !== "/" &&
          path !== "/robots.txt" &&
          path !== "/sitemap.xml" &&
          path !== "/llms.txt" &&
          path !== "/llms-full.txt" &&
          !path.startsWith("/.well-known") &&
          !path.startsWith("/exam") &&
          !path.startsWith("/faq") &&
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
