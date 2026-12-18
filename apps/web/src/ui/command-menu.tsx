// Derived styling. See THIRD_PARTY_NOTICES.md.
import type { ComponentProps, ReactNode } from "react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@ui-sdk/react/command";
import type {
  CommandInputState,
  CommandItemProps,
  CommandItemState,
  CommandListState,
  CommandProps,
  CommandShortcutState,
} from "@ui-sdk/react/command";
import type { PartProps } from "@ui-sdk/react/primitive";
import { cn } from "cn";
import { tv } from "tailwind-variants";
import type { VariantProps } from "tailwind-variants";
import { Modal } from "./modal";

// The wrappers merge static classes, so callers pass class strings, not render functions.
type ClassProps<State> = Omit<PartProps<"div", State>, "className" | "children"> & {
  children?: ReactNode;
  className?: string;
};
type InputProps = Omit<PartProps<"input", CommandInputState>, "className"> & {
  className?: string;
};
type ItemProps = Omit<
  ClassProps<CommandItemState>,
  "value" | "defaultValue" | "onChange" | "onSelect"
> &
  CommandItemProps;

type DialogProps = CommandProps & {
  children: ReactNode;
  className?: string;
  overlayClassName?: string;
  onCloseAutoFocus?: ComponentProps<typeof Modal.Content>["onCloseAutoFocus"];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

function Dialog({
  children,
  className,
  overlayClassName,
  onCloseAutoFocus,
  open,
  onOpenChange,
  ...props
}: DialogProps) {
  return (
    <Modal.Root open={open} onOpenChange={onOpenChange} presentation="dialog">
      <Modal.Content
        overlayClassName={overlayClassName}
        showClose={false}
        onCloseAutoFocus={onCloseAutoFocus}
        className={cn(
          "mt-20 mb-auto flex max-h-[calc(100dvh-6rem)] max-w-[720px] flex-col overflow-hidden rounded-2xl",
          className,
        )}
      >
        <Command
          className={cn(
            "grid min-h-0 flex-auto auto-cols-auto grid-flow-row grid-rows-[auto_minmax(0,1fr)_auto] divide-y divide-stroke-soft-200",
            "max-[650px]:flex-1",
          )}
          {...props}
        >
          {children}
        </Command>
      </Modal.Content>
    </Modal.Root>
  );
}

const DialogTitle = Modal.Title;
const DialogDescription = Modal.Description;

function Input({ className, ...props }: InputProps) {
  return (
    <CommandInput
      className={cn(
        "w-full bg-transparent text-paragraph-sm text-text-strong-950 outline-none transition duration-200 ease-out placeholder:[transition:inherit] placeholder:text-text-soft-400 focus:outline-none",
        className,
      )}
      {...props}
    />
  );
}

const listVariants = tv({
  base: "flex min-h-0 flex-1 flex-col divide-y divide-stroke-soft-200 overflow-auto",
  variants: { elevated: { true: "shadow-regular-md" } },
});

function List({
  className,
  elevated,
  ...props
}: ClassProps<CommandListState> & VariantProps<typeof listVariants>) {
  return <CommandList className={listVariants({ elevated, className })} {...props} />;
}

function Group({ className, ...props }: ClassProps<Record<string, never>>) {
  return <CommandGroup className={cn("relative px-2 py-3", className)} {...props} />;
}

const Empty = CommandEmpty;
const Separator = CommandSeparator;

const itemVariants = tv({
  base: [
    "flex items-center gap-3 rounded-10 bg-bg-white-0",
    "cursor-[var(--interactive-cursor)] text-paragraph-sm text-text-strong-950",
    "transition duration-200 ease-out data-highlighted:bg-bg-weak-50",
  ],
  variants: {
    size: { small: "px-3 py-2.5", medium: "px-3 py-3" },
  },
  defaultVariants: { size: "small" },
});

function Item({ className, size, ...props }: ItemProps & VariantProps<typeof itemVariants>) {
  return <CommandItem className={itemVariants({ size, className })} {...props} />;
}

function Shortcut({ className, ...props }: ClassProps<CommandShortcutState>) {
  return (
    <CommandShortcut
      className={cn("ms-auto text-label-xs text-text-sub-600", className)}
      {...props}
    />
  );
}

export const CommandMenu = {
  Root: Command,
  Dialog,
  DialogTitle,
  DialogDescription,
  Input,
  List,
  Group,
  Empty,
  Item,
  Separator,
  Shortcut,
};
