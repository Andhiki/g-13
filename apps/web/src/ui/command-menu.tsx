// Derived styling. See THIRD_PARTY_NOTICES.md.
import type { ComponentProps, ReactNode } from "react";
import {
  Command,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandList,
} from "@ui-sdk/react/command";
import type {
  CommandInputState,
  CommandItemProps,
  CommandItemState,
  CommandListState,
  CommandProps,
} from "@ui-sdk/react/command";
import type { PartProps } from "@ui-sdk/react/primitive";
import { useLocale } from "../useLocale";
import { Modal } from "./modal";
import { cn } from "./tv";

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
  onCloseAutoFocus?: ComponentProps<typeof Modal.Content>["onCloseAutoFocus"];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

function Dialog({
  children,
  className,
  onCloseAutoFocus,
  open,
  onOpenChange,
  ...props
}: DialogProps) {
  const { text } = useLocale("common");
  return (
    <Modal.Root open={open} onOpenChange={onOpenChange} presentation="dialog">
      <Modal.Content
        showClose={false}
        onCloseAutoFocus={onCloseAutoFocus}
        className={cn(
          "mt-20 mb-auto flex max-h-[calc(100dvh-6rem)] max-w-[720px] flex-col overflow-hidden rounded-2xl ring-1 ring-stroke-sub-300",
          className,
        )}
      >
        <Command
          className="grid min-h-0 flex-auto auto-cols-auto grid-flow-row grid-rows-[auto_minmax(0,1fr)_auto] divide-y divide-stroke-soft-200 max-[650px]:flex-1"
          announcement={(change) => {
            if (change.type !== "results") return null;
            if (change.loading) return text("Searching…");
            if (change.count === 0) return text("No matching results.");
            return text(change.count === 1 ? "{{count}} result" : "{{count}} results", {
              count: change.count,
            });
          }}
          {...props}
        >
          {children}
        </Command>
      </Modal.Content>
    </Modal.Root>
  );
}

function Input({ className, ...props }: InputProps) {
  return (
    <CommandInput
      className={cn(
        "w-full bg-transparent text-paragraph-sm text-text-strong-950 outline-none transition duration-200 ease-out placeholder:[transition:inherit] placeholder:text-text-sub-600 focus:outline-none",
        className,
      )}
      {...props}
    />
  );
}

function List({ className, ...props }: ClassProps<CommandListState>) {
  return (
    <CommandList
      className={cn(
        "flex min-h-0 flex-1 flex-col divide-y divide-stroke-soft-200 overflow-auto",
        className,
      )}
      {...props}
    />
  );
}

function Group({ className, ...props }: ClassProps<Record<string, never>>) {
  return <CommandGroup className={cn("relative px-2 py-3", className)} {...props} />;
}

function GroupLabel({ className, ...props }: ClassProps<Record<string, never>>) {
  return (
    <CommandGroupLabel
      className={cn("px-3 pb-1.5 pt-1 text-label-xs text-text-sub-600", className)}
      {...props}
    />
  );
}

function Item({ className, ...props }: ItemProps) {
  return (
    <CommandItem
      className={cn(
        "flex items-center gap-3 rounded-10 bg-bg-white-0 px-3 py-2.5",
        "cursor-[var(--interactive-cursor)] text-paragraph-sm text-text-strong-950",
        "transition duration-200 ease-out data-highlighted:bg-bg-weak-50",
        className,
      )}
      {...props}
    />
  );
}

export const CommandMenu = {
  Dialog,
  DialogTitle: Modal.Title,
  DialogDescription: Modal.Description,
  Input,
  List,
  Group,
  GroupLabel,
  Item,
};
