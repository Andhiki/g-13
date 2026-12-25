// Derived toast styling. See THIRD_PARTY_NOTICES.md.
import {
  toast as sdkToast,
  ToastAction,
  Toast as ToastPrimitive,
  ToastDescription,
  ToastRegion,
  ToastTitle,
} from "@ui-sdk/react/toast";
import type { ToastOptions, ToastRegionProps } from "@ui-sdk/react/toast";
import { RiCheckboxCircleFill } from "@remixicon/react";
import type { ReactElement, ReactNode } from "react";
import { cn } from "./tv";

type CustomToastOptions = Omit<ToastOptions<ReactNode>, "title" | "type"> & {
  className?: string;
};

let customToastCount = 0;

function custom(render: (id: string) => ReactElement, options: CustomToastOptions = {}): string {
  const id = options.id ?? `g13-custom-toast-${++customToastCount}`;
  const { className, data, ...toastOptions } = options;
  return sdkToast({
    ...toastOptions,
    id,
    title: render(id),
    data: { custom: true, className, value: data },
  });
}

function SuccessToast({ message }: { message: string }) {
  return (
    <div className="w-full rounded-lg bg-bg-white-0 px-2.5 py-2 text-paragraph-sm text-text-strong-950 shadow-regular-md ring-1 ring-inset ring-stroke-soft-200">
      <div className="grid w-full auto-cols-auto grid-flow-col grid-cols-[auto_minmax(0,1fr)] items-start gap-2 transition duration-200 ease-out">
        <RiCheckboxCircleFill className="size-5 shrink-0 text-success-base" aria-hidden="true" />
        {message}
      </div>
    </div>
  );
}

function success(message: string, options?: CustomToastOptions): string {
  return custom(() => <SuccessToast message={message} />, options);
}

export const toast = Object.assign(
  (...args: Parameters<typeof sdkToast>) => sdkToast(...args),
  sdkToast,
  { custom, success },
);

export function Toaster({
  className,
  ...props
}: Omit<ToastRegionProps, "side" | "align" | "children">) {
  // The SDK's own style centers a "center" region (left 50%, translate -50%). Centering it here too
  // pushes it half its width to the left, off a phone's screen.
  return (
    <ToastRegion
      side="bottom"
      align="center"
      className={cn(
        "pointer-events-none fixed bottom-4 top-auto z-50 h-[var(--toast-front-height)] w-[min(356px,calc(100vw-2rem))] data-expanded:h-[calc(var(--toast-stack-height)+(var(--toast-count)-1)*12px)]",
        typeof className === "string" ? className : undefined,
      )}
      {...props}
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
        "pointer-events-auto absolute inset-x-0 bottom-0 z-[calc(100-var(--toast-index))] h-[var(--toast-height)] [--toast-y:calc(var(--toast-index)*-12px)] translate-x-[var(--toast-swipe-x,0px)] translate-y-[calc(var(--toast-y)+var(--toast-swipe-y,0px))] scale-[calc(1-var(--toast-index)*0.05)] transition-[translate,scale,opacity,height] duration-400 data-expanded:translate-y-[calc(-1*(var(--toast-offset)+var(--toast-index)*12px))] data-expanded:scale-100 data-swiping:transition-none data-starting-style:transition-none data-starting-style:opacity-0 data-ending-style:opacity-0 data-starting-style:data-front:translate-y-full",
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
        <ToastAction className="shrink-0 rounded-md px-2 py-1 text-label-xs text-primary-base transition hover:bg-bg-weak-50 focus-visible:outline-2 focus-visible:outline-primary-base" />
      </div>
    </ToastPrimitive>
  );
}
