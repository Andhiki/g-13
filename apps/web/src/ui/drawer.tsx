// Built on @ui-sdk/react/drawer. The sheet's translate, backdrop dim, drag, snap points and the
// reduced-motion fade belong to the library; this wrapper only owns surfaces and the asChild
// translation the call sites use.
import { createContext, useContext } from "react";
import type {
  CSSProperties,
  ComponentProps,
  ComponentPropsWithoutRef,
  ElementType,
  ReactNode,
  Ref,
} from "react";
import {
  Drawer as UixDrawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHandle,
  DrawerTitle,
  DrawerTrigger,
} from "@ui-sdk/react/drawer";
import type {
  DrawerContentState,
  DrawerHandleState,
  DrawerProps,
  DrawerSide,
  SnapPoint,
} from "@ui-sdk/react/drawer";
import type { PartProps } from "@ui-sdk/react/primitive";
import { cn } from "cn";
import { asChildRender, focusTargetAfterCallback } from "./as-child";

const DrawerContext = createContext<{
  side: DrawerSide;
  modal: boolean | "trap-focus";
}>({ side: "left", modal: true });

type RootProps = Omit<
  DrawerProps,
  "onOpenChange" | "side" | "snapPoints" | "defaultSnapPoint" | "onSnapPointChange"
> & {
  side?: DrawerSide;
  onOpenChange?: (open: boolean) => void;
  snapPoints?: SnapPoint[];
  defaultSnapPoint?: SnapPoint;
  onSnapPointChange?: (snapPoint: SnapPoint) => void;
};

function Root({
  children,
  side = "left",
  modal = true,
  onOpenChange,
  snapPoints,
  defaultSnapPoint,
  onSnapPointChange,
  ...props
}: RootProps) {
  const context = { side, modal };
  return (
    <UixDrawer
      {...props}
      side={side}
      modal={modal}
      snapPoints={snapPoints}
      defaultSnapPoint={defaultSnapPoint}
      onSnapPointChange={onSnapPointChange ? (point) => onSnapPointChange(point) : undefined}
      onOpenChange={(open) => onOpenChange?.(open)}
    >
      <DrawerContext.Provider value={context}>{children}</DrawerContext.Provider>
    </UixDrawer>
  );
}

type DrawerPartProps<T extends ElementType> = Omit<
  ComponentProps<T>,
  "children" | "className" | "render" | "style"
> & {
  asChild?: boolean;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
};

function Trigger({
  asChild,
  className,
  children,
  ...props
}: DrawerPartProps<typeof DrawerTrigger>) {
  return (
    <DrawerTrigger
      className={className}
      {...props}
      {...asChildRender(asChild, children, "Drawer.Trigger")}
    />
  );
}

type ContentProps = Omit<
  PartProps<"div", DrawerContentState>,
  "children" | "className" | "render" | "style"
> & {
  ref?: Ref<HTMLDivElement>;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  onOpenAutoFocus?: (event: Event) => void;
};

function Content({ ref, className, style, onOpenAutoFocus, children, ...props }: ContentProps) {
  const { side, modal } = useContext(DrawerContext);
  return (
    <>
      {modal === true && (
        <DrawerBackdrop className="fixed inset-0 bg-overlay backdrop-blur-[10px]" />
      )}
      <DrawerContent
        {...props}
        ref={ref}
        initialFocus={
          onOpenAutoFocus
            ? focusTargetAfterCallback(onOpenAutoFocus, "align-drawer-open-auto-focus")
            : undefined
        }
        style={style}
        className={cn(
          "relative flex w-full max-w-[400px] flex-col border-stroke-soft-200 bg-bg-white-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] focus:outline-none after:pointer-events-none after:absolute after:bg-inherit after:content-[''] data-[side=left]:border-r data-[side=left]:after:inset-y-0 data-[side=left]:after:right-full data-[side=left]:after:w-24 data-[side=right]:border-l data-[side=right]:after:inset-y-0 data-[side=right]:after:left-full data-[side=right]:after:w-24 data-[side=bottom]:border-t data-[side=bottom]:after:-inset-x-px data-[side=bottom]:after:top-full data-[side=bottom]:after:h-24 data-[side=top]:border-b data-[side=top]:after:-inset-x-px data-[side=top]:after:bottom-full data-[side=top]:after:h-24",
          (side === "bottom" || side === "top") && "h-auto max-h-[85dvh] max-w-none",
          side === "bottom" && "rounded-t-10 pt-0",
          side === "top" && "rounded-b-10 pb-0",
          className,
        )}
      >
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain rounded-[inherit]">
          {children}
        </div>
      </DrawerContent>
    </>
  );
}

type HandleProps = Omit<PartProps<"button", DrawerHandleState>, "className" | "children"> & {
  className?: string;
  children?: ReactNode;
};

function Handle({ className, children, ...props }: HandleProps) {
  return (
    <div className={cn("flex shrink-0 justify-center py-1.5", className)}>
      <DrawerHandle
        {...props}
        className="relative flex h-6 w-24 cursor-grab items-center justify-center rounded-lg outline-none select-none active:cursor-grabbing before:absolute before:inset-x-0 before:-inset-y-2.5 before:content-[''] focus-visible:[&>span]:bg-primary-base"
      >
        <span className="h-1 w-10 rounded-full bg-stroke-soft-200" aria-hidden="true">
          {children}
        </span>
      </DrawerHandle>
    </div>
  );
}

function Grip({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      aria-hidden="true"
      className={cn("flex shrink-0 justify-center pt-2.5 pb-1", className)}
      {...props}
    >
      <span className="h-1 w-10 rounded-full bg-stroke-soft-200" />
    </div>
  );
}

function Title({ asChild, className, children, ...props }: DrawerPartProps<typeof DrawerTitle>) {
  return (
    <DrawerTitle
      className={className}
      {...props}
      {...asChildRender(asChild, children, "Drawer.Title")}
    />
  );
}

function Description({
  asChild,
  className,
  children,
  ...props
}: DrawerPartProps<typeof DrawerDescription>) {
  return (
    <DrawerDescription
      className={className}
      {...props}
      {...asChildRender(asChild, children, "Drawer.Description")}
    />
  );
}

function Close({ asChild, className, children, ...props }: DrawerPartProps<typeof DrawerClose>) {
  return (
    <DrawerClose
      className={className}
      {...props}
      {...asChildRender(asChild, children, "Drawer.Close")}
    />
  );
}

function Header({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      className={cn("flex items-center gap-3 border-stroke-soft-200 p-5", className)}
      {...props}
    />
  );
}

function Body({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain", className)}
      {...props}
    />
  );
}

export const Drawer = {
  Root,
  Trigger,
  Close,
  Content,
  Header,
  Title,
  Description,
  Body,
  Handle,
  Grip,
};
