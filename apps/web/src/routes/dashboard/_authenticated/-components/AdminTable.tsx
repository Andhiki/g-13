import type { ComponentProps, ReactNode } from "react";
import { Button } from "@/ui/button";
import { Typography } from "@/ui/typography";

export function AdminTableHeader({ columns, children }: { columns: string; children: ReactNode }) {
  return (
    <div
      className={`hidden items-center gap-4 border-b border-stroke-soft-200 bg-bg-weak-50 px-4 py-2 text-label-xs text-text-sub-600 lg:sticky lg:top-0 lg:z-10 lg:grid ${columns}`}
    >
      {children}
    </div>
  );
}

export function AdminTableRow({
  id,
  className,
  selected,
  onSelect,
  children,
}: {
  id?: string;
  className: string;
  selected: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    // A pointer shortcut; each row's inspect button is the keyboard path.
    // react-doctor-disable-next-line react-doctor/click-events-have-key-events,react-doctor/no-noninteractive-element-interactions
    <article
      id={id}
      data-selected={selected}
      onClick={(event) => {
        if (event.target instanceof Element && event.target.closest("button, a")) return;
        if (!window.getSelection()?.toString()) onSelect();
      }}
      className={`grid items-center gap-2 max-lg:data-[selected=true]:bg-primary-alpha-16 max-lg:data-[selected=true]:hover:bg-primary-alpha-16 border-b border-stroke-soft-200 px-3 py-2 transition-colors hover:bg-bg-weak-50/60 lg:gap-4 lg:px-4 lg:py-3 xl:cursor-[var(--interactive-cursor)] xl:data-[selected=true]:bg-primary-alpha-16 xl:data-[selected=true]:hover:bg-primary-alpha-16 ${className}`}
    >
      {children}
    </article>
  );
}

export function AdminTableInspectButton({
  as = "h3",
  ariaLabel,
  selected,
  onSelect,
  className = "min-w-0",
  children,
}: {
  as?: "h3" | "p";
  ariaLabel: string;
  selected: boolean;
  onSelect: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Typography as={as} variant="labelSmall" className={className}>
      <Button.Root
        variant="link"
        size="xxsmall"
        onClick={onSelect}
        className="block max-w-full text-left max-lg:min-h-6"
        aria-label={ariaLabel}
        aria-pressed={selected}
      >
        {children}
      </Button.Root>
    </Typography>
  );
}

export function AdminTableMeta({ children }: { children: ReactNode }) {
  return (
    <Typography as="span" variant="caption" color="muted" className="block min-w-0 lg:hidden">
      <span className="flex min-w-0 items-center gap-1.5">{children}</span>
    </Typography>
  );
}

/** A right-aligned number column, shown from the table layout up. */
export function AdminTableNumber({ children }: { children: ReactNode }) {
  return (
    <Typography
      variant="caption"
      color="muted"
      className="hidden tabular-nums lg:block lg:text-right"
    >
      {children}
    </Typography>
  );
}

export function AdminTableAction({
  label,
  children,
  variant = "neutral",
  onClick,
}: {
  label: string;
  children: ReactNode;
  variant?: "neutral" | "primary" | "error";
  onClick: ComponentProps<"button">["onClick"];
}) {
  return (
    <Button.Root
      size="xxsmall"
      variant={variant}
      mode="ghost"
      compact
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      {children}
      {label}
    </Button.Root>
  );
}
