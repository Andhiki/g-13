import {
  forwardRef,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocale } from "@/useLocale";
import { turnstileSiteKeyQueryOptions } from "../-client/queries";

type TurnstileRenderOptions = {
  sitekey: string;
  execution?: "render" | "execute";
  appearance?: "always" | "execute" | "interaction-only";
  "response-field"?: boolean;
  callback?: (token: string) => void;
  "error-callback"?: (code?: string) => void;
  "expired-callback"?: () => void;
  "timeout-callback"?: () => void;
  "before-interactive-callback"?: () => void;
  "after-interactive-callback"?: () => void;
};

type TurnstileApi = {
  render: (container: string | HTMLElement, options: TurnstileRenderOptions) => string;
  execute: (container: string | HTMLElement) => void;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
  getResponse: (widgetId?: string) => string | undefined;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let scriptPromise: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Turnstile requires a browser environment"));
  }
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_SRC}"]`);
    const script = existing ?? document.createElement("script");
    script.addEventListener(
      "load",
      () => {
        if (window.turnstile) resolve(window.turnstile);
        else {
          script.remove();
          scriptPromise = null;
          reject(new Error("Turnstile script loaded without exposing an API"));
        }
      },
      { once: true },
    );
    script.addEventListener(
      "error",
      () => {
        scriptPromise = null;
        script.remove();
        reject(new Error("Failed to load Turnstile"));
      },
      { once: true },
    );
    if (!existing) {
      script.src = SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      // oxlint-disable-next-line unicorn/prefer-dom-node-append -- Cloudflare Workers types declare Element.append for HTMLRewriter
      document.head.appendChild(script);
    }
  });
  return scriptPromise;
}

/** A fresh token, or why there is none: the check never loaded, or it was not completed. */
type ChallengeResult =
  { status: "passed"; token: string } | { status: "incomplete" } | { status: "unavailable" };

export type TurnstileFieldHandle = {
  // Runs the invisible challenge, loading it first when an earlier load failed.
  execute: () => Promise<ChallengeResult>;
};

const CHALLENGE_TIMEOUT_MS = 15_000;

export const TurnstileField = forwardRef<TurnstileFieldHandle>(
  function TurnstileField(_props, ref) {
    const { text } = useLocale("lecturers");
    const queryClient = useQueryClient();
    const [interactive, setInteractive] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const widgetIdRef = useRef<string | null>(null);
    const pendingRef = useRef<{
      resolve: (result: ChallengeResult) => void;
      timer: ReturnType<typeof setTimeout>;
    } | null>(null);

    function settle(result: ChallengeResult) {
      const pending = pendingRef.current;
      if (!pending) return;
      clearTimeout(pending.timer);
      pendingRef.current = null;
      setInteractive(false);
      pending.resolve(result);
    }

    // Someone has to act on the widget now, so only its own timeout may end the challenge.
    function startInteraction() {
      if (pendingRef.current) clearTimeout(pendingRef.current.timer);
      setInteractive(true);
    }

    function endInteraction() {
      const pending = pendingRef.current;
      if (pending) {
        pending.timer = setTimeout(() => settle({ status: "incomplete" }), CHALLENGE_TIMEOUT_MS);
      }
      setInteractive(false);
    }

    useEffect(() => {
      if (interactive) containerRef.current?.focus();
    }, [interactive]);

    /** Renders the widget once; after a failed load, calling it again retries. */
    async function mountWidget() {
      const { siteKey } = await queryClient.ensureQueryData(turnstileSiteKeyQueryOptions());
      const api = await loadTurnstile();
      if (!containerRef.current) throw new Error("The review form was closed");
      widgetIdRef.current ??= api.render(containerRef.current, {
        sitekey: siteKey,
        execution: "execute",
        appearance: "interaction-only",
        "response-field": false,
        callback: (token) => settle({ status: "passed", token }),
        "error-callback": () => settle({ status: "incomplete" }),
        "expired-callback": () => settle({ status: "incomplete" }),
        "timeout-callback": () => settle({ status: "incomplete" }),
        "before-interactive-callback": startInteraction,
        "after-interactive-callback": endInteraction,
      });
      return { api, widgetId: widgetIdRef.current };
    }

    const mountOnOpen = useEffectEvent(() => {
      // Submitting retries a failed load and reports it.
      mountWidget().catch(() => {});
    });
    const unmount = useEffectEvent(() => {
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Widget already gone; nothing to clean up.
        }
      }
      widgetIdRef.current = null;
      settle({ status: "incomplete" });
    });
    useEffect(() => {
      mountOnOpen();
      return () => unmount();
    }, []);

    useImperativeHandle(ref, () => ({
      execute: () =>
        new Promise<ChallengeResult>((resolve) => {
          // Drop any earlier pending challenge before starting a new one.
          settle({ status: "incomplete" });
          const timer = setTimeout(
            () => settle({ status: widgetIdRef.current ? "incomplete" : "unavailable" }),
            CHALLENGE_TIMEOUT_MS,
          );
          const pending = { resolve, timer };
          pendingRef.current = pending;
          mountWidget()
            .then(({ api, widgetId }) => {
              if (pendingRef.current !== pending) return;
              api.reset(widgetId);
              api.execute(widgetId);
            })
            .catch(() => {
              if (pendingRef.current === pending) settle({ status: "unavailable" });
            });
        }),
    }));

    // The container has no visual footprint until Cloudflare asks for a click.
    return (
      <div
        ref={containerRef}
        tabIndex={-1}
        role={interactive ? "group" : undefined}
        aria-label={interactive ? text("Security check") : undefined}
      />
    );
  },
);
