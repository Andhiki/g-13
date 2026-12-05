import {
  Combobox,
  ComboboxChip,
  ComboboxChipRemove,
  ComboboxChips,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxValue,
} from "@ui-sdk/react/combobox";
import { useId, useRef, useState } from "react";
import { RiCheckLine, RiCloseLine } from "@remixicon/react";
import { Typography } from "@/ui/typography";
import { toast } from "@/ui/toast";

export type RelationOption<Id extends string> = { id: Id; label: string; detail?: string };

/**
 * A relationship edited where the record is inspected: chips for the linked records and a
 * searchable list to add more. Each change saves at once; removing a chip is the undo.
 * `single` keeps at most one link, and choosing another replaces it.
 */
export function RelationField<Id extends string>({
  label,
  options,
  value,
  placeholder,
  emptyText,
  single = false,
  disabled = false,
  errorMessage,
  onChange,
}: {
  label: string;
  options: readonly RelationOption<Id>[];
  value: readonly Id[];
  placeholder: string;
  emptyText: string;
  single?: boolean;
  disabled?: boolean;
  /** The toast for a failed save; the field returns to the saved links. */
  errorMessage: (error: unknown) => string;
  /** Saves the links and resolves once the inspector has the saved value. */
  onChange: (next: Id[]) => Promise<unknown>;
}) {
  const id = useId();
  const [field, setField] = useState<HTMLDivElement | null>(null);
  // Shown while a save is in flight, so the chip moves at once.
  const [optimistic, setOptimistic] = useState<Id[] | null>(null);
  const latest = useRef(0);
  const shown = optimistic ?? [...value];
  const byId = new Map(options.map((option) => [option.id, option]));
  const labelOf = (optionId: Id) => byId.get(optionId)?.label ?? optionId;

  async function save(next: Id[]) {
    const change = ++latest.current;
    setOptimistic(next);
    try {
      await onChange(next);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      if (change === latest.current) setOptimistic(null);
    }
  }

  return (
    <div>
      <Typography
        as="label"
        variant="labelSmall"
        color="strong"
        htmlFor={id}
        className="mb-1.5 block"
      >
        {label}
      </Typography>
      <Combobox
        multiple
        value={shown}
        itemToLabel={labelOf}
        onValueChange={(next) => void save(single ? next.slice(-1) : next)}
        disabled={disabled}
      >
        <ComboboxChips
          ref={setField}
          className="flex min-h-9 w-full flex-wrap items-center gap-1 rounded-10 border border-stroke-soft-200 bg-bg-white-0 p-1 transition-colors focus-within:border-stroke-strong-950 data-disabled:opacity-60"
        >
          <ComboboxValue>
            {() =>
              shown.map((linked) => (
                <ComboboxChip
                  key={linked}
                  value={linked}
                  className="flex h-6 max-w-full items-center gap-1 rounded-md bg-bg-weak-50 ps-2 pe-0.5 text-label-xs text-text-strong-950 data-highlighted:bg-bg-soft-200"
                >
                  <span className="truncate" title={byId.get(linked)?.detail}>
                    {labelOf(linked)}
                  </span>
                  <ComboboxChipRemove
                    aria-label={`Remove ${labelOf(linked)}`}
                    className="flex size-5 shrink-0 items-center justify-center rounded text-text-sub-600 hover:bg-bg-soft-200 hover:text-text-strong-950"
                  >
                    <RiCloseLine aria-hidden="true" className="size-3.5" />
                  </ComboboxChipRemove>
                </ComboboxChip>
              ))
            }
          </ComboboxValue>
          <ComboboxInput
            id={id}
            placeholder={placeholder}
            className="h-7 min-w-24 flex-1 bg-transparent px-2 text-paragraph-sm text-text-strong-950 outline-none placeholder:text-text-soft-400"
          />
        </ComboboxChips>
        <ComboboxContent
          anchor={field}
          side="bottom"
          align="start"
          sideOffset={4}
          className="z-50 max-h-64 w-[var(--anchor-width)] overflow-y-auto rounded-10 border border-stroke-soft-200 bg-bg-white-0 p-1 shadow-regular-md"
        >
          <ComboboxEmpty className="p-3 text-paragraph-sm text-text-sub-600">
            {emptyText}
          </ComboboxEmpty>
          <ComboboxList aria-label={label}>
            {options.map((option) => (
              <ComboboxItem
                key={option.id}
                value={option.id}
                label={option.detail ? `${option.detail} ${option.label}` : option.label}
                className="flex min-h-8 cursor-[var(--interactive-cursor)] items-center gap-2 rounded-md px-2 py-1 text-paragraph-sm text-text-strong-950 data-highlighted:bg-bg-weak-50"
              >
                {(state) => (
                  <>
                    <span className="min-w-0 flex-1 truncate">{option.label}</span>
                    {option.detail && (
                      <Typography as="span" variant="code" color="muted" className="shrink-0">
                        {option.detail}
                      </Typography>
                    )}
                    <RiCheckLine
                      aria-hidden="true"
                      className={`size-4 shrink-0 text-primary-base ${state.selected ? "" : "invisible"}`}
                    />
                  </>
                )}
              </ComboboxItem>
            ))}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  );
}
