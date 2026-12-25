// Derived styling. See THIRD_PARTY_NOTICES.md.
import { RiCloseLine } from "@remixicon/react";
import { createContext, useContext, useState } from "react";
import type { ComponentProps, ElementType, ReactNode, Ref } from "react";
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@ui-sdk/react/dialog";
import type { DialogContentState } from "@ui-sdk/react/dialog";
import type { PartProps } from "@ui-sdk/react/primitive";
import { useLocale } from "../useLocale";
import { asChildRender, focusTargetAfterCallback } from "./as-child";
import { CompactButton } from "./compact-button";
import { cn } from "./tv";

type ModalPartProps<T extends ElementType> = Omit<
  ComponentProps<T>,
  "children" | "className" | "render" | "style"
> & {
  asChild?: boolean;
  children?: ReactNode;
  className?: string;
};

function Title({ asChild, className, children, ...props }: ModalPartProps<typeof DialogTitle>) {
  return (
    <DialogTitle
      className={cn(!asChild && "text-label-sm text-text-strong-950", className)}
      {...props}
      {...asChildRender(asChild, children, "Modal.Title")}
    />
  );
}

function Description({
  asChild,
  className,
  children,
  ...props
}: ModalPartProps<typeof DialogDescription>) {
  return (
    <DialogDescription
      className={cn(!asChild && "text-paragraph-xs text-text-sub-600", className)}
      {...props}
      {...asChildRender(asChild, children, "Modal.Description")}
    />
  );
}

function Trigger({ asChild, className, children, ...props }: ModalPartProps<typeof DialogTrigger>) {
  return (
    <DialogTrigger
      className={className}
      {...props}
      {...asChildRender(asChild, children, "Modal.Trigger")}
    />
  );
}

function Close({ asChild, className, children, ...props }: ModalPartProps<typeof DialogClose>) {
  return (
    <DialogClose
      className={className}
      {...props}
      {...asChildRender(asChild, children, "Modal.Close")}
    />
  );
}

type ModalContentProps = Omit<
  PartProps<"div", DialogContentState>,
  "children" | "className" | "render" | "style"
> & {
  ref?: Ref<HTMLDivElement>;
  children?: ReactNode;
  className?: string;
  overlayClassName?: string;
  showClose?: boolean;
  // Legacy focus-hook names are kept so existing call sites remain source-compatible. ui-sdk owns
  // Escape through its layer stack, so there is no escape hook to expose here.
  onOpenAutoFocus?: (event: Event) => void;
  onCloseAutoFocus?: (event: Event) => void;
};

function Root({ presentation = "auto", ...props }: ComponentProps<typeof Dialog>) {
  return <Dialog presentation={presentation} {...props} />;
}

const ModalContext = createContext({ open: false, showClose: true });

export function useModalOpen() {
  return useContext(ModalContext).open;
}

function ModalPanel({
  open,
  presentation,
  showClose,
  closeLabel,
  children,
}: {
  open: boolean;
  presentation: DialogContentState["presentation"];
  showClose: boolean;
  closeLabel: string;
  children: ReactNode;
}) {
  const [lastOpenChildren, setLastOpenChildren] = useState(children);

  // The SDK keeps the panel visible on exit even if the caller clears its content on close.
  if (open && children !== lastOpenChildren) setLastOpenChildren(children);
  const context = { open, showClose };

  return (
    <ModalContext.Provider value={context}>
      {/* A centered modal opened from a drawer lives inside the drawer's DOM, so the drawer would
          claim presses on its text as drags and clear the selection. As a sheet it drags itself. */}
      <div
        inert={!open}
        data-drawer-no-drag={presentation === "sheet" ? undefined : ""}
        className="relative flex min-h-0 flex-auto flex-col overflow-hidden"
      >
        {open ? children : lastOpenChildren}
        {showClose && (
          <DialogClose
            data-drawer-no-drag=""
            render={
              <CompactButton className="absolute top-4 right-4 z-10" aria-label={closeLabel} />
            }
          >
            <RiCloseLine aria-hidden="true" />
          </DialogClose>
        )}
      </div>
    </ModalContext.Provider>
  );
}

function Header({ className, ...props }: ComponentProps<"div">) {
  const { showClose } = useContext(ModalContext);
  return (
    <div
      data-slot="modal-header"
      className={cn(
        "shrink-0 border-b border-stroke-soft-200 px-5 py-4",
        showClose && "pr-12",
        className,
      )}
      {...props}
    />
  );
}

function Body({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="modal-body"
      className={cn("min-h-0 flex-auto overflow-y-auto overscroll-contain p-5", className)}
      {...props}
    />
  );
}

function Footer({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="modal-footer"
      className={cn(
        "flex shrink-0 items-center justify-end gap-2 border-t border-stroke-soft-200 px-5 py-3.5",
        className,
      )}
      {...props}
    />
  );
}

function Content({
  ref,
  className,
  overlayClassName,
  children,
  showClose = true,
  onOpenAutoFocus,
  onCloseAutoFocus,
  ...props
}: ModalContentProps) {
  const { text } = useLocale("common");
  // A modal opened inside a React Flow graph lives in the graph's DOM, where the page scroll lock
  // does not reach. `nowheel` keeps wheel events over the modal from panning the graph behind it.
  return (
    <>
      <DialogBackdrop
        className={cn(
          "nowheel fixed inset-0 z-50 bg-overlay backdrop-blur-[10px] transition-opacity duration-150 ease-[ease] data-starting-style:opacity-0 data-ending-style:opacity-0",
          overlayClassName,
        )}
      />
      <DialogContent
        ref={ref}
        {...props}
        initialFocus={
          onOpenAutoFocus ? focusTargetAfterCallback(onOpenAutoFocus, "open-auto-focus") : undefined
        }
        finalFocus={
          onCloseAutoFocus
            ? focusTargetAfterCallback(onCloseAutoFocus, "close-auto-focus")
            : undefined
        }
        className={cn(
          "nowheel fixed inset-0 z-50 m-auto flex h-fit max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[400px] flex-col overflow-hidden rounded-20 bg-bg-white-0 shadow-regular-md focus:outline-none transition-[opacity,scale] duration-150 ease-[ease] data-starting-style:opacity-0 data-starting-style:scale-95 data-ending-style:opacity-0 data-ending-style:scale-95",
          "data-[presentation=sheet]:relative data-[presentation=sheet]:inset-auto data-[presentation=sheet]:my-0 data-[presentation=sheet]:h-auto data-[presentation=sheet]:max-h-[85dvh] data-[presentation=sheet]:w-full data-[presentation=sheet]:max-w-none data-[presentation=sheet]:rounded-b-none data-[presentation=sheet]:transition-none data-[presentation=sheet]:data-starting-style:scale-100 data-[presentation=sheet]:data-starting-style:opacity-100 data-[presentation=sheet]:data-ending-style:scale-100 data-[presentation=sheet]:data-ending-style:opacity-100 data-[presentation=sheet]:after:pointer-events-none data-[presentation=sheet]:after:absolute data-[presentation=sheet]:after:inset-x-0 data-[presentation=sheet]:after:top-full data-[presentation=sheet]:after:h-24 data-[presentation=sheet]:after:bg-inherit data-[presentation=sheet]:after:content-['']",
          className,
          "data-[presentation=sheet]:overflow-visible",
        )}
      >
        {(state) => (
          <>
            {state.presentation === "sheet" && (
              <div aria-hidden="true" className="flex shrink-0 justify-center pt-2.5 pb-1">
                <span className="h-1 w-10 rounded-full bg-stroke-soft-200" />
              </div>
            )}
            <ModalPanel
              open={state.open}
              presentation={state.presentation}
              showClose={showClose}
              closeLabel={text("Close dialog")}
            >
              {children}
            </ModalPanel>
            {state.presentation === "sheet" && (
              <div aria-hidden="true" className="h-[env(safe-area-inset-bottom)] shrink-0" />
            )}
          </>
        )}
      </DialogContent>
    </>
  );
}

export const Modal = {
  Root,
  Trigger,
  Close,
  Title,
  Description,
  Content,
  Header,
  Body,
  Footer,
};
