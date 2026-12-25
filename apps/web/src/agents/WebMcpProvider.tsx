import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import type { WebMcpModelContext, WebMcpToolDefinition } from "./webmcp.d";

const loadWebMcpTools = () => import("./webmcp-tools");

function getWebMcpModelContext(): WebMcpModelContext | null {
  if (
    typeof document !== "undefined" &&
    typeof document.modelContext?.registerTool === "function"
  ) {
    return document.modelContext;
  }
  if (
    typeof navigator !== "undefined" &&
    typeof navigator.modelContext?.registerTool === "function"
  ) {
    return navigator.modelContext;
  }
  return null;
}

function unregisterTools(context: WebMcpModelContext, names: readonly (string | null)[]) {
  if (typeof context.unregisterTool !== "function") return;
  for (const name of names) {
    if (name) void Promise.resolve(context.unregisterTool(name)).catch(() => {});
  }
}

async function registerToolSafely(
  context: WebMcpModelContext,
  tool: WebMcpToolDefinition,
  signal: AbortSignal,
): Promise<string | null> {
  try {
    await context.registerTool(tool, { signal });
    return tool.name;
  } catch {
    // Ignore duplicate registration or browser-rejected optional options.
    try {
      await context.registerTool(tool);
      return tool.name;
    } catch {
      // Keep page completely free of console errors if registration is unavailable.
      return null;
    }
  }
}

/**
 * Lazily registers WebMCP tools when the browser exposes `document.modelContext`
 * or `navigator.modelContext`. Complete no-op on browsers without WebMCP support
 * and never blocks hydration or first paint.
 */
export function WebMcpProvider() {
  const queryClient = useQueryClient();
  const router = useRouter();

  useEffect(() => {
    const modelContext = getWebMcpModelContext();
    if (!modelContext) return;

    let cancelled = false;
    const controller = new AbortController();
    const registeredNames: string[] = [];
    let timerId: ReturnType<typeof setTimeout> | undefined;
    let idleId: number | undefined;

    const register = () => {
      void loadWebMcpTools()
        .then(async ({ createWebMcpTools }) => {
          if (cancelled) return;
          const context = getWebMcpModelContext();
          if (!context) return;
          const tools = createWebMcpTools({ queryClient, router });
          const results = await Promise.all(
            tools.map((tool) => registerToolSafely(context, tool, controller.signal)),
          );
          if (cancelled) {
            unregisterTools(context, results);
            return;
          }
          for (const name of results) {
            if (name) registeredNames.push(name);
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
      unregisterTools(modelContext, registeredNames);
    };
  }, [queryClient, router]);

  return null;
}
