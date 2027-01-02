// Derived toast styling. See THIRD_PARTY_NOTICES.md.
import {
  toast as sdkToast,
  ToastAction,
  Toast as ToastPrimitive,
  ToastDescription,
  ToastRegion,
  ToastTitle,
} from "@ui-sdk/react/toast";
import type { ToastOptions } from "@ui-sdk/react/toast";
import { RiCheckboxCircleFill } from "@remixicon/react";
import type { ReactNode } from "react";
import { cn } from "./tv";

export type CustomToastOptions = Omit<ToastOptions<ReactNode>, "title" | "type"> & {
  className?: string;
};

export function dispatchRawToast(...args: Parameters<typeof sdkToast>): string {
  return sdkToast(...args);
}

export function dispatchErrorToast(
  title: ReactNode,
  options?: Omit<ToastOptions<ReactNode>, "title" | "type">,
): string {
  return sdkToast.error(title, options);
}

export function dispatchCustomToast(
  id: string,
  title: ReactNode,
  options: CustomToastOptions = {},
): string {
  const { className, data, ...toastOptions } = options;
  return sdkToast({
    ...toastOptions,
    id,
    title,
    data: { custom: true, className, value: data },
  });
}

function SuccessToast({ message }: { message: string }) {
  return (
    <div className="w-full rounded-lg bg-bg-white-0 px-2.5 py-2 text-paragraph-sm text-text-strong-950 shadow-regular-md ring-1 ring-inset ring-stroke-soft-200">
      <div className="grid w-full auto-cols-auto grid-flow-col grid-cols-[auto_minmax(0,1fr)] items-start gap-2 transition-colors duration-200 ease-out motion-reduce:transition-none">
        <RiCheckboxCircleFill className="size-5 shrink-0 text-success-base" aria-hidden="true" />
        {message}
      </div>
    </div>
  );
}

export function dispatchSuccessToast(
  id: string,
  message: string,
  options?: CustomToastOptions,
): string {
  return dispatchCustomToast(id, <SuccessToast message={message} />, options);
}

export function dismissToast(id?: string): void {
  sdkToast.dismiss(id);
}

export function ToastRegionHost() {
  // The SDK's own style centers a "center" region (left 50%, translate -50%). Centering it here too
  // pushes it half its width to the left, off a phone's screen.
  return (
    <ToastRegion
      side="bottom"
      align="center"
      className="pointer-events-none fixed bottom-[max(1rem,env(safe-area-inset-bottom))] top-auto z-50 h-[var(--toast-front-height)] w-[min(356px,calc(100vw-2rem))] data-expanded:h-[calc(var(--toast-stack-height)+(var(--toast-count)-1)*12px)]"
    >
      {(data) => <ToastContent data={data.data} />}
    </ToastRegion>
  );
}

function ToastContent({ data }: { data: unknown }) {
  const isCustom = typeof data === "object" && data !== null && "custom" in data;
  const customClass =
    isCustom && "className" in data && typeof data.className === "string"
      ? data.className
      : undefined;
  return (
    <ToastPrimitive
      className={cn(
        "pointer-events-auto absolute inset-x-0 bottom-0 z-[calc(100-var(--toast-index))] h-[var(--toast-height)] [--toast-y:calc(var(--toast-index)*-12px)] translate-x-[var(--toast-swipe-x,0px)] translate-y-[calc(var(--toast-y)+var(--toast-swipe-y,0px))] scale-[calc(1-var(--toast-index)*0.05)] transition-[translate,scale,opacity,height] duration-400 motion-reduce:transition-none data-expanded:translate-y-[calc(-1*(var(--toast-offset)+var(--toast-index)*12px))] data-expanded:scale-100 data-swiping:transition-none data-starting-style:transition-none data-starting-style:opacity-0 data-ending-style:opacity-0 data-starting-style:data-front:translate-y-full",
        isCustom
          ? "overflow-visible bg-transparent p-0 shadow-none ring-0"
          : "overflow-hidden rounded-lg bg-bg-white-0 px-2.5 py-2 text-paragraph-sm text-text-strong-950 shadow-regular-md ring-1 ring-inset ring-stroke-soft-200",
        customClass,
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <div className="min-w-0 flex-1">
          <ToastTitle />
          <ToastDescription />
        </div>
        <ToastAction className="shrink-0 rounded-md px-2 py-1 text-label-xs text-primary-base transition-colors duration-200 ease-out hover:bg-bg-weak-50 focus-visible:outline-2 focus-visible:outline-primary-base motion-reduce:transition-none" />
      </div>
    </ToastPrimitive>
  );
}
