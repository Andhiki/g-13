import type { KeyboardEvent, Ref } from "react";
import { RiCloseLine, RiSearchLine } from "@remixicon/react";
import { tv } from "tailwind-variants";
import type { VariantProps } from "tailwind-variants";
import { CompactButton } from "./compact-button";
import { FormInput } from "./form-control";
import { Kbd } from "./kbd";

const searchField = tv({
  slots: {
    root: [
      "flex w-full items-center gap-2 border border-stroke-soft-200 text-text-sub-600",
      "transition-[border-color,background-color,box-shadow] duration-150 ease-out",
      "hover:border-stroke-sub-300 focus-within:border-primary-base focus-within:ring-4 focus-within:ring-primary-alpha-16",
    ],
    icon: "pointer-events-none shrink-0",
    input:
      "h-full min-w-0 flex-1 appearance-none bg-transparent text-text-strong-950 outline-none placeholder:text-text-soft-400 [&::-webkit-search-cancel-button]:appearance-none",
  },
  variants: {
    size: {
      default: {
        root: "h-10 rounded-10 bg-bg-white-0 px-3 sm:pointer-fine:h-9",
        icon: "size-4",
      },
      hero: {
        root: "h-12 rounded-full bg-bg-white-0/85 pl-4 pr-3 shadow-regular-sm backdrop-blur-xl focus-within:bg-bg-white-0",
        icon: "size-5 text-primary-base",
        input: "sm:pointer-fine:text-paragraph-md",
      },
    },
  },
  defaultVariants: { size: "default" },
});

/**
 * A labelled search box. Escape clears a filled field, then leaves an empty
 * one. The shortcut hint shows while the field is empty; the clear button
 * replaces it once there is text.
 */
export function SearchField({
  size,
  value,
  onValueChange,
  label,
  placeholder,
  clearLabel,
  hint,
  name,
  toolParamDescription,
  inputRef,
  onKeyDown,
  className,
}: VariantProps<typeof searchField> & {
  value: string;
  onValueChange: (value: string) => void;
  label: string;
  placeholder: string;
  clearLabel: string;
  hint?: string;
  name?: string;
  toolParamDescription?: string;
  inputRef?: Ref<HTMLInputElement>;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  className?: string;
}) {
  const styles = searchField({ size });
  return (
    <label className={styles.root({ className })}>
      <RiSearchLine aria-hidden="true" className={styles.icon()} />
      <FormInput
        ref={inputRef}
        variant="bare"
        type="search"
        name={name}
        toolparamdescription={toolParamDescription}
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onValueChange={onValueChange}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.defaultPrevented || event.key !== "Escape") return;
          event.preventDefault();
          if (value) onValueChange("");
          else event.currentTarget.blur();
        }}
        className={styles.input()}
      />
      {value ? (
        <CompactButton
          size={size === "hero" ? "large" : "medium"}
          aria-label={clearLabel}
          onClick={() => onValueChange("")}
        >
          <RiCloseLine aria-hidden="true" className="size-3.5" />
        </CompactButton>
      ) : (
        hint && <Kbd.Root aria-hidden="true">{hint}</Kbd.Root>
      )}
    </label>
  );
}
