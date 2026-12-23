import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";

/**
 * Lazily registers WebMCP tools when the browser exposes `document.modelContext`
 * or `navigator.modelContext`. Complete no-op on browsers without WebMCP support
 * and never blocks hydration or first paint.
 */
export function WebMcpProvider() {
  const queryClient = useQueryClient();
  const router = useRouter();

  useEffect(() => {
    const modelContext =
      typeof document !== "undefined" && typeof document.modelContext?.registerTool === "function"
        ? document.modelContext
        : typeof navigator !== "undefined" &&
            typeof navigator.modelContext?.registerTool === "function"
          ? navigator.modelContext
          : null;

    if (!modelContext) return;

    let cancelled = false;
    const controller = new AbortController();
    const registeredNames: string[] = [];
    let timerId: ReturnType<typeof setTimeout> | undefined;
    let idleId: number | undefined;

    const register = () => {
      void import("./webmcp-tools")
        .then(async ({ createWebMcpTools, getWebMcpModelContext }) => {
          if (cancelled) return;
          const context = getWebMcpModelContext();
          if (!context) return;
          const tools = createWebMcpTools({ queryClient, router });
          for (const tool of tools) {
            if (cancelled) return;
            try {
              await context.registerTool(tool, { signal: controller.signal });
              registeredNames.push(tool.name);
            } catch {
              // Ignore duplicate registration or browser-rejected optional options.
              try {
                await context.registerTool(tool);
                registeredNames.push(tool.name);
              } catch {
                // Keep page completely free of console errors if registration is unavailable.
              }
            }
          }
        })
        .catch(() => {
          // Never surface WebMCP module load issues as runtime errors.
        });
    };

    if (typeof window.requestIdleCallback === "function") {
      idleId = window.requestIdleCallback(register, { timeout: 1000 });
    } else {
      timerId = setTimeout(register, 150);
    }

    return () => {
      cancelled = true;
      if (idleId !== undefined && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId);
      }
      if (timerId !== undefined) clearTimeout(timerId);
      controller.abort();
      if (typeof modelContext.unregisterTool === "function") {
        for (const name of registeredNames) {
          void Promise.resolve(modelContext.unregisterTool(name)).catch(() => {});
        }
      }
    };
  }, [queryClient, router]);

  return null;
}
