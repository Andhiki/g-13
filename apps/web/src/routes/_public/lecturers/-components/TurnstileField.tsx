import { useEffect, useEffectEvent, useImperativeHandle, useRef, useState } from "react";
import type { Ref } from "react";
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
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let scriptPromise: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement("script");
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
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    // oxlint-disable-next-line unicorn/prefer-dom-node-append -- Cloudflare Workers types declare Element.append for HTMLRewriter
    document.head.appendChild(script);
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

type ChallengeState =
  | { status: "idle" }
  | {
      status: "pending";
      seq: number;
      dispatched: boolean;
      resolve: (result: ChallengeResult) => void;
      timer: ReturnType<typeof setTimeout> | null;
    };

export function TurnstileField({ ref }: { ref?: Ref<TurnstileFieldHandle> }) {
  const { text } = useLocale("lecturers");
  const queryClient = useQueryClient();
  const [isInteractive, setIsInteractive] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const execSeqRef = useRef(0);
  const stateRef = useRef<ChallengeState>({ status: "idle" });

  function settle(result: ChallengeResult, seq?: number) {
    const state = stateRef.current;
    if (state.status !== "pending") return;
    if (seq !== undefined && state.seq !== seq) return;
    if (state.timer !== null) clearTimeout(state.timer);
    stateRef.current = { status: "idle" };
    setIsInteractive(false);
    state.resolve(result);
  }

  // Only settle/update from widget callbacks once the current execution has been dispatched.
  function settleFromWidget(result: ChallengeResult) {
    const state = stateRef.current;
    if (state.status !== "pending" || !state.dispatched) return;
    settle(result, state.seq);
  }

  // Someone has to act on the widget now, so only its own timeout may end the challenge.
  function startInteraction() {
    const state = stateRef.current;
    if (state.status !== "pending" || !state.dispatched) return;
    if (state.timer !== null) {
      clearTimeout(state.timer);
      state.timer = null;
    }
    setIsInteractive(true);
  }

  function endInteraction() {
    const state = stateRef.current;
    if (state.status !== "pending" || !state.dispatched) return;
    if (state.timer !== null) clearTimeout(state.timer);
    const { seq } = state;
    state.timer = setTimeout(() => settle({ status: "incomplete" }, seq), CHALLENGE_TIMEOUT_MS);
    setIsInteractive(false);
  }

  useEffect(() => {
    if (isInteractive) containerRef.current?.focus();
  }, [isInteractive]);

  /** Renders the widget once; after a failed load, calling it again retries. */
  async function mountWidget() {
    const { siteKey } = await queryClient.ensureQueryData(turnstileSiteKeyQueryOptions());
    const api = await loadTurnstile();
    if (!containerRef.current) throw new Error("The review form was closed");
    if (!widgetIdRef.current) {
      widgetIdRef.current = api.render(containerRef.current, {
        sitekey: siteKey,
        execution: "execute",
        appearance: "interaction-only",
        "response-field": false,
        callback: (token) => settleFromWidget({ status: "passed", token }),
        "error-callback": () => settleFromWidget({ status: "incomplete" }),
        "expired-callback": () => settleFromWidget({ status: "incomplete" }),
        "timeout-callback": () => settleFromWidget({ status: "incomplete" }),
        "before-interactive-callback": startInteraction,
        "after-interactive-callback": endInteraction,
      });
    }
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
        const seq = ++execSeqRef.current;
        const timer = setTimeout(
          () => settle({ status: widgetIdRef.current ? "incomplete" : "unavailable" }, seq),
          CHALLENGE_TIMEOUT_MS,
        );
        stateRef.current = { status: "pending", seq, dispatched: false, resolve, timer };
        mountWidget()
          .then(({ api, widgetId }) => {
            const state = stateRef.current;
            if (state.status !== "pending" || state.seq !== seq) return;
            api.reset(widgetId);
            state.dispatched = true;
            api.execute(widgetId);
          })
          .catch(() => {
            settle({ status: "unavailable" }, seq);
          });
      }),
  }));

  // The container has no visual footprint until Cloudflare asks for a click.
  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      role={isInteractive ? "group" : undefined}
      aria-label={isInteractive ? text("Security check") : undefined}
    />
  );
}
