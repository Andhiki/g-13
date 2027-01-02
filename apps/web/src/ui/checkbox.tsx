import { Checkbox as CheckboxPrimitive, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import { RiCheckLine } from "@remixicon/react";
import { useId } from "react";
import type { ReactNode } from "react";
import { Typography } from "./typography";

/** A checkbox with its label; the whole row toggles it. `detail` sits at the end of the row. */
export function CheckboxRow({
  checked,
  onCheckedChange,
  children,
  detail,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  children: ReactNode;
  detail?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-2.5">
      <CheckboxPrimitive
        id={id}
        checked={checked}
        onCheckedChange={(next) => onCheckedChange(next === true)}
        className="flex size-5 shrink-0 items-center justify-center rounded-md bg-bg-white-0 text-static-white dark:text-static-black ring-1 ring-inset ring-stroke-sub-300 outline-none transition-[color,background-color,box-shadow] duration-200 ease-out hover:bg-bg-weak-50 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-base data-checked:bg-primary-base data-checked:ring-primary-base data-checked:hover:bg-primary-darker dark:data-checked:hover:bg-primary-base/85"
      >
        <CheckboxIndicator>
          <RiCheckLine aria-hidden="true" className="size-4" />
        </CheckboxIndicator>
      </CheckboxPrimitive>
      <label
        htmlFor={id}
        className="flex min-h-9 min-w-0 flex-1 cursor-[var(--interactive-cursor)] items-center justify-between gap-3 pointer-coarse:min-h-11"
      >
        <Typography as="span" variant="paragraph" color="strong">
          {children}
        </Typography>
        {detail && (
          <Typography as="span" variant="caption" color="muted" className="shrink-0">
            {detail}
          </Typography>
        )}
      </label>
    </div>
  );
}
