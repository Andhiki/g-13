import {
  Combobox as ComboboxPrimitive,
  ComboboxContent as ComboboxContentPrimitive,
  ComboboxEmpty as ComboboxEmptyPrimitive,
  ComboboxGroup as ComboboxGroupPrimitive,
  ComboboxGroupLabel as ComboboxGroupLabelPrimitive,
  ComboboxInput as ComboboxInputPrimitive,
  ComboboxItem as ComboboxItemPrimitive,
  ComboboxList as ComboboxListPrimitive,
} from "@ui-sdk/react/combobox";
import type { ComboboxProps } from "@ui-sdk/react/combobox";
import { RiSearchLine } from "@remixicon/react";
import { createContext, useContext, useState } from "react";
import type { ComponentProps } from "react";
import { useLocale } from "../useLocale";
import { cn } from "./tv";

const ComboboxAnchorContext = createContext<{
  anchor: HTMLDivElement | null;
  setAnchor: (el: HTMLDivElement | null) => void;
}>({ anchor: null, setAnchor: () => {} });

function Root<T = string>(props: ComboboxProps<T, false>) {
  const { text } = useLocale();
  const [anchor, setAnchor] = useState<HTMLDivElement | null>(null);
  return (
    <ComboboxAnchorContext.Provider value={{ anchor, setAnchor }}>
      <ComboboxPrimitive<T, false>
        announcement={(change) =>
          change.type === "results" && !change.loading
            ? text("resultCount", { count: change.count })
            : null
        }
        {...props}
      />
    </ComboboxAnchorContext.Provider>
  );
}

function Input({
  size = "default",
  className,
  ...props
}: Omit<ComponentProps<typeof ComboboxInputPrimitive>, "size"> & { size?: "default" | "sm" }) {
  const { setAnchor } = useContext(ComboboxAnchorContext);
  return (
    <div
      ref={setAnchor}
      className={cn(
        "flex items-center gap-2 rounded-10 border border-stroke-soft-200 px-3 transition-colors focus-within:border-stroke-strong-950",
        size === "sm" ? "h-9" : "h-10",
      )}
    >
      <RiSearchLine aria-hidden="true" className="size-5 shrink-0 text-text-sub-600" />
      <ComboboxInputPrimitive
        className={cn(
          "h-full w-full min-w-0 bg-transparent text-form-control text-text-strong-950 outline-none transition duration-200 ease-out placeholder:text-text-sub-600",
          typeof className === "string" ? className : undefined,
        )}
        {...props}
      />
    </div>
  );
}

function Content({ anchor, className, ...props }: ComponentProps<typeof ComboboxContentPrimitive>) {
  const { anchor: contextAnchor } = useContext(ComboboxAnchorContext);
  return (
    <ComboboxContentPrimitive
      anchor={anchor ?? contextAnchor}
      side="bottom"
      align="start"
      sideOffset={4}
      className={cn(
        "max-h-64 w-[var(--anchor-width)] overflow-y-auto overscroll-contain rounded-10 border border-stroke-soft-200 bg-bg-white-0 p-1 shadow-regular-md",
        typeof className === "string" ? className : undefined,
      )}
      {...props}
    />
  );
}

function Empty({ className, ...props }: ComponentProps<typeof ComboboxEmptyPrimitive>) {
  return (
    <ComboboxEmptyPrimitive
      className={cn(
        "not-empty:p-3 text-paragraph-sm text-text-sub-600",
        typeof className === "string" ? className : undefined,
      )}
      {...props}
    />
  );
}

function GroupLabel({ className, ...props }: ComponentProps<typeof ComboboxGroupLabelPrimitive>) {
  return (
    <ComboboxGroupLabelPrimitive
      className={cn(
        "px-2 pb-1 pt-2 text-label-xs text-text-sub-600",
        typeof className === "string" ? className : undefined,
      )}
      {...props}
    />
  );
}

function Item<T = string>({
  className,
  ...props
}: ComponentProps<typeof ComboboxItemPrimitive<T>>) {
  return (
    <ComboboxItemPrimitive
      className={cn(
        "flex min-h-9 cursor-[var(--interactive-cursor)] items-center gap-3 rounded-md bg-bg-white-0 px-2 py-1.5 text-paragraph-sm text-text-strong-950 transition duration-200 ease-out data-highlighted:bg-bg-weak-50",
        typeof className === "string" ? className : undefined,
      )}
      {...props}
    />
  );
}

export const Combobox = {
  Root,
  Input,
  Content,
  Empty,
  List: ComboboxListPrimitive,
  Group: ComboboxGroupPrimitive,
  GroupLabel,
  Item,
};
