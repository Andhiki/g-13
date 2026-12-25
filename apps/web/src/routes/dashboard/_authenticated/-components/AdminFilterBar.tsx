import type { ReactNode } from "react";
import { RiCloseLine, RiSearchLine } from "@remixicon/react";
import { adminSearchMaxLength } from "@/server/admin/schemas";
import { Button } from "@/ui/button";
import { CompactButton } from "@/ui/compact-button";
import { FormInput } from "@/ui/form-control";
import { DetailsToggleButton } from "./AdminPageHeader";

export type AdminFilterTab<T extends string> = {
  value: T;
  label: string;
  /** The tab holds at least one row. A dot, because counting a tab scans it. */
  has?: boolean;
};

type AdminFilterSearch = {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel: string;
};

type AdminDetailsToggle = {
  available: boolean;
  visible: boolean;
  onToggle: () => void;
};

export function AdminFilterBar<T extends string>({
  ariaLabel,
  tabs,
  activeTab,
  onTabChange,
  tabLabelClassName,
  search,
  detailsToggle,
  children,
}: {
  ariaLabel: string;
  tabs: readonly AdminFilterTab<T>[];
  activeTab: T;
  onTabChange: (value: T) => void;
  tabLabelClassName?: string;
  search?: AdminFilterSearch;
  detailsToggle?: AdminDetailsToggle;
  children?: ReactNode;
}) {
  const rightTools = search ? (
    <div className="flex w-full items-center gap-2 sm:w-auto">
      {children}
      <AdminSearchInput {...search} />
      {detailsToggle && <DetailsToggleButton {...detailsToggle} />}
    </div>
  ) : detailsToggle ? (
    <>
      {children}
      <DetailsToggleButton {...detailsToggle} />
    </>
  ) : (
    children
  );

  return (
    <div
      className="flex min-h-11 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-stroke-soft-200 px-3 py-1.5"
      aria-label={ariaLabel}
    >
      <div className="flex items-center gap-1 overflow-x-auto">
        {tabs.map((tab) => {
          const active = activeTab === tab.value;
          return (
            <Button.Root
              key={tab.value}
              size="xxsmall"
              variant="neutral"
              mode={active ? "lighter" : "ghost"}
              aria-pressed={active}
              onClick={() => onTabChange(tab.value)}
            >
              <span className={tabLabelClassName}>{tab.label}</span>
              {tab.has && (
                <span
                  className="ms-2 size-1.5 shrink-0 rounded-full bg-error-base"
                  role="img"
                  aria-label="Has items"
                />
              )}
            </Button.Root>
          );
        })}
      </div>
      {rightTools}
    </div>
  );
}

function AdminSearchInput({ value, onChange, placeholder, ariaLabel }: AdminFilterSearch) {
  return (
    <label className="relative flex flex-1 items-center sm:w-60">
      <RiSearchLine
        className="pointer-events-none absolute left-2.5 size-3.5 text-text-sub-600"
        aria-hidden="true"
      />
      <FormInput
        variant="bare"
        type="search"
        maxLength={adminSearchMaxLength}
        value={value}
        onValueChange={onChange}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="h-10 w-full appearance-none rounded-md border border-stroke-soft-200 bg-bg-white-0 pl-9 pr-8 text-text-strong-950 placeholder:text-text-sub-600 focus:border-stroke-strong-950 focus:outline-none sm:pointer-fine:h-7 sm:pointer-fine:pl-8 sm:pointer-fine:pr-7 [&::-webkit-search-cancel-button]:appearance-none"
      />
      {value && (
        <CompactButton
          size="medium"
          onClick={() => onChange("")}
          aria-label="Clear filter"
          className="absolute right-1.5"
        >
          <RiCloseLine aria-hidden="true" className="size-3.5" />
        </CompactButton>
      )}
    </label>
  );
}
