// Zero-dependency lazy shim so `@ui-sdk/react/toast` stays out of `__root__`.
import { lazy, Suspense, useSyncExternalStore } from "react";
import type { ReactElement, ReactNode } from "react";
import type { ToastOptions } from "@ui-sdk/react/toast";
import type {
  dismissToast,
  dispatchCustomToast,
  dispatchErrorToast,
  dispatchRawToast,
  dispatchSuccessToast,
} from "./toast-region";

type CustomToastOptions = Omit<ToastOptions<ReactNode>, "title" | "type"> & {
  className?: string;
};

type ToastRegionModule = {
  dismissToast: typeof dismissToast;
  dispatchCustomToast: typeof dispatchCustomToast;
  dispatchErrorToast: typeof dispatchErrorToast;
  dispatchRawToast: typeof dispatchRawToast;
  dispatchSuccessToast: typeof dispatchSuccessToast;
};

let customToastCount = 0;
let activated = false;
let regionLoaded: ToastRegionModule | null = null;
let regionPromise: Promise<ToastRegionModule> | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getActivated() {
  return activated;
}

function getServerActivated() {
  return false;
}

function ensureRegion(): Promise<ToastRegionModule> {
  if (!activated) {
    activated = true;
    for (const listener of listeners) listener();
  }
  if (!regionPromise) {
    regionPromise = import("./toast-region").then(
      (module) => {
        regionLoaded = module;
        return module;
      },
      (loadError: unknown) => {
        regionPromise = null;
        throw loadError;
      },
    );
  }
  return regionPromise;
}

function dispatchWhenReady(run: (module: ToastRegionModule) => void): void {
  void ensureRegion()
    .then(run)
    .catch(() => {});
}

function nextToastId(provided?: string): string {
  return provided ?? `g13-custom-toast-${++customToastCount}`;
}

function showRaw(options: ToastOptions<ReactNode>): string {
  const id = nextToastId(options.id);
  const payload = { ...options, id };
  if (regionLoaded) return regionLoaded.dispatchRawToast(payload);
  dispatchWhenReady((module) => module.dispatchRawToast(payload));
  return id;
}

function error(
  title: ReactNode,
  options?: Omit<ToastOptions<ReactNode>, "title" | "type">,
): string {
  const id = nextToastId(options?.id);
  const payload = { ...options, id };
  if (regionLoaded) return regionLoaded.dispatchErrorToast(title, payload);
  dispatchWhenReady((module) => module.dispatchErrorToast(title, payload));
  return id;
}

function custom(render: (id: string) => ReactElement, options: CustomToastOptions = {}): string {
  const id = nextToastId(options.id);
  const title = render(id);
  if (regionLoaded) return regionLoaded.dispatchCustomToast(id, title, options);
  dispatchWhenReady((module) => module.dispatchCustomToast(id, title, options));
  return id;
}

function success(message: string, options?: CustomToastOptions): string {
  const id = nextToastId(options?.id);
  if (regionLoaded) return regionLoaded.dispatchSuccessToast(id, message, options);
  dispatchWhenReady((module) => module.dispatchSuccessToast(id, message, options));
  return id;
}

function dismiss(id?: string): void {
  if (regionLoaded) {
    regionLoaded.dismissToast(id);
    return;
  }
  if (regionPromise) {
    void regionPromise.then((module) => module.dismissToast(id)).catch(() => {});
  }
}

export const toast = Object.assign(showRaw, { custom, success, error, dismiss });

const LazyToastRegion = lazy(() =>
  import("./toast-region").then((module) => ({ default: module.ToastRegionHost })),
);

export function Toaster() {
  const isActive = useSyncExternalStore(subscribe, getActivated, getServerActivated);
  if (!isActive) return null;
  return (
    <Suspense fallback={null}>
      <LazyToastRegion />
    </Suspense>
  );
}
