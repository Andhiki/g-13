import {
  Combobox,
  ComboboxChip,
  ComboboxChipRemove,
  ComboboxChips,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemText,
  ComboboxList,
  ComboboxValue,
} from "@ui-sdk/react/combobox";
import { Button as ButtonPrimitive } from "@ui-sdk/react/button";
import { useId, useRef, useState } from "react";
import {
  RiArrowRightUpLine,
  RiCheckLine,
  RiCheckboxCircleFill,
  RiCloseLine,
  RiErrorWarningFill,
} from "@remixicon/react";
import { Button } from "@/ui/button";
import { Typography } from "@/ui/typography";

export type RelationOption<Id extends string> = {
  id: Id;
  label: string;
  detail?: string;
};

type SaveState<Id extends string> =
  | { kind: "idle" }
  | { kind: "saving"; optimistic: Id[] }
  | { kind: "saved"; undoTo: Id[] | null }
  | { kind: "failed"; message: string };

function useRelationSave<Id extends string>({
  value,
  canUndo,
  errorMessage,
  onChange,
}: {
  value: readonly Id[];
  canUndo: boolean;
  errorMessage: (error: unknown) => string;
  onChange: (next: Id[]) => Promise<void>;
}) {
  const [saveState, setSaveState] = useState<SaveState<Id>>({ kind: "idle" });
  const inFlightRef = useRef(false);
  const queuedRef = useRef<{ next: Id[]; previous: Id[]; undoing: boolean } | null>(null);
  const shown = saveState.kind === "saving" ? saveState.optimistic : [...value];

  async function runSave(initial: { next: Id[]; previous: Id[]; undoing: boolean }) {
    inFlightRef.current = true;
    let current = initial;
    try {
      while (true) {
        setSaveState({ kind: "saving", optimistic: current.next });
        try {
          await onChange(current.next);
        } catch (error) {
          const pending = queuedRef.current;
          if (!pending) {
            setSaveState({ kind: "failed", message: errorMessage(error) });
            return;
          }
          queuedRef.current = null;
          current = pending;
          continue;
        }
        const pending = queuedRef.current;
        if (!pending) {
          setSaveState({
            kind: "saved",
            undoTo: canUndo && !current.undoing ? current.previous : null,
          });
          return;
        }
        queuedRef.current = null;
        current = pending;
      }
    } finally {
      inFlightRef.current = false;
    }
  }

  function save(next: Id[], undoing = false) {
    const previous = shown;
    if (inFlightRef.current) {
      queuedRef.current = {
        next,
        previous: queuedRef.current?.previous ?? previous,
        undoing,
      };
      setSaveState({ kind: "saving", optimistic: next });
      return;
    }
    void runSave({ next, previous, undoing });
  }

  return { saveState, shown, save };
}

/**
 * A relationship edited where the record is inspected: chips for the linked records and a
 * searchable list to add more. Each change saves at once, so a finished save offers Undo.
 * `isSingle` keeps at most one link, and choosing another replaces it. `chipShowsDetail` names a
 * chip by its option's detail, such as a course code, with the label on hover. With `onOpen`, a chip's
 * label opens the linked record. A failed save shows its reason under the field. Set `canUndo`
 * to false when saving the earlier links again would not restore them exactly.
 */
export function RelationField<Id extends string>({
  label,
  options,
  value,
  placeholder,
  emptyText,
  isSingle = false,
  disabled = false,
  errorMessage,
  onChange,
  onOpen,
  chipShowsDetail = false,
  chipStyle,
  canUndo = true,
}: {
  label: string;
  options: readonly RelationOption<Id>[];
  value: readonly Id[];
  placeholder: string;
  emptyText: string;
  isSingle?: boolean;
  disabled?: boolean;
  /** Why a save failed; the field returns to the saved links. */
  errorMessage: (error: unknown) => string;
  /** Saves the links and resolves once the inspector has the saved value. */
  onChange: (next: Id[]) => Promise<void>;
  onOpen?: (id: Id) => void;
  chipShowsDetail?: boolean;
  /** Tint for a linked record's chip, from the enum value its link carries. */
  chipStyle?: (id: Id) => { className: string } | undefined;
  canUndo?: boolean;
}) {
  const id = useId();
  const [fieldElement, setFieldElement] = useState<HTMLDivElement | null>(null);
  // Each pick saves on its own, so the list closes and the inspector stays readable.
  const [isOpen, setIsOpen] = useState(false);
  const { saveState, shown, save } = useRelationSave({ value, canUndo, errorMessage, onChange });
  const linkedIds = new Set(shown);
  const optionById = new Map(options.map((option) => [option.id, option]));
  const labelOf = (optionId: Id) => optionById.get(optionId)?.label ?? optionId;
  const chipText = (optionId: Id) =>
    (chipShowsDetail && optionById.get(optionId)?.detail) || labelOf(optionId);
  const undoTo = saveState.kind === "saved" ? saveState.undoTo : null;

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <Typography as="label" variant="labelSmall" color="strong" htmlFor={id}>
          {label}
        </Typography>
        <SaveStatus
          state={saveState}
          label={label}
          onUndo={undoTo ? () => save(undoTo, true) : undefined}
        />
      </div>
      <Combobox
        multiple
        autoHighlight
        value={shown}
        itemToLabel={labelOf}
        open={isOpen}
        onOpenChange={setIsOpen}
        onValueChange={(next) => {
          setIsOpen(false);
          save(isSingle ? next.slice(-1) : next);
        }}
        disabled={disabled}
      >
        <ComboboxChips
          ref={setFieldElement}
          aria-invalid={saveState.kind === "failed"}
          className="flex min-h-9 w-full flex-wrap items-center gap-1 rounded-10 border border-stroke-soft-200 bg-bg-white-0 p-1 transition-colors focus-within:border-stroke-strong-950 aria-invalid:border-error-base data-disabled:opacity-60"
        >
          <ComboboxValue>
            {() =>
              shown.map((linked) => {
                const style = chipStyle?.(linked);
                return (
                  <ComboboxChip
                    key={linked}
                    value={linked}
                    className={`flex h-7 max-w-full items-center gap-0.5 rounded-md ps-2 pe-0.5 text-label-xs ${style?.className ?? "bg-bg-weak-50 text-text-strong-950 data-highlighted:bg-bg-soft-200"}`}
                  >
                    {onOpen ? (
                      <ButtonPrimitive
                        title={`Open ${labelOf(linked)}`}
                        aria-label={labelOf(linked)}
                        className="flex min-w-0 items-center gap-0.5 underline-offset-2 hover:underline"
                        onClick={(event) => {
                          event.stopPropagation();
                          onOpen(linked);
                        }}
                      >
                        <span className="truncate">{chipText(linked)}</span>
                        <RiArrowRightUpLine
                          aria-hidden="true"
                          className="size-3.5 shrink-0 text-text-strong-950"
                        />
                      </ButtonPrimitive>
                    ) : (
                      <span
                        className="truncate"
                        title={chipShowsDetail ? labelOf(linked) : optionById.get(linked)?.detail}
                      >
                        {chipText(linked)}
                      </span>
                    )}
                    <ComboboxChipRemove
                      aria-label={`Remove ${labelOf(linked)}`}
                      className={`flex size-6 shrink-0 items-center justify-center rounded text-text-sub-600 hover:bg-bg-soft-200 hover:text-text-strong-950 ${onOpen ? "ms-1 rounded-s-none border-s border-stroke-sub-300" : ""}`}
                    >
                      <RiCloseLine aria-hidden="true" className="size-3.5" />
                    </ComboboxChipRemove>
                  </ComboboxChip>
                );
              })
            }
          </ComboboxValue>
          <ComboboxInput
            id={id}
            placeholder={placeholder}
            onKeyDown={(event) => {
              // Holding Backspace to clear a search must not go on to delete saved links.
              if (event.key === "Backspace" && event.repeat && event.currentTarget.value === "") {
                event.preventDefault();
              }
            }}
            className={`h-6 ${isSingle ? "min-w-24" : "min-w-44"} flex-1 bg-transparent px-2 text-paragraph-sm text-text-strong-950 outline-none placeholder:text-text-sub-600`}
          />
        </ComboboxChips>
        <ComboboxContent
          anchor={fieldElement}
          side="bottom"
          align="start"
          sideOffset={4}
          className="z-50 max-h-52 w-[var(--anchor-width)] overflow-y-auto rounded-10 border border-stroke-soft-200 bg-bg-white-0 p-1 shadow-regular-md"
        >
          <ComboboxEmpty className="p-3 text-paragraph-sm text-text-sub-600 empty:hidden">
            {emptyText}
          </ComboboxEmpty>
          <ComboboxList aria-label={label}>
            {options
              .filter((option) => !linkedIds.has(option.id))
              .map((option) => (
                <RelationOptionItem key={option.id} option={option} />
              ))}
            {isSingle || shown.length === 0 ? null : (
              <ComboboxGroup className="mt-1 border-t border-stroke-soft-200 pt-1">
                <ComboboxGroupLabel className="px-2 py-1 text-label-xs text-text-sub-600">
                  Linked
                </ComboboxGroupLabel>
                {options
                  .filter((option) => linkedIds.has(option.id))
                  .map((option) => (
                    <RelationOptionItem key={option.id} option={option} />
                  ))}
              </ComboboxGroup>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      {saveState.kind === "failed" && <SaveFailure message={saveState.message} />}
    </div>
  );
}

function SaveStatus<Id extends string>({
  state,
  label,
  onUndo,
}: {
  state: SaveState<Id>;
  label: string;
  onUndo: (() => void) | undefined;
}) {
  if (state.kind === "saving") {
    return (
      <Typography as="span" role="status" variant="caption" color="muted">
        Saving…
      </Typography>
    );
  }
  if (state.kind === "saved") {
    return (
      <span className="flex items-center gap-1.5">
        <span role="status" className="flex items-center gap-1 text-success-dark">
          <RiCheckboxCircleFill aria-hidden="true" className="size-3.5" />
          <Typography as="span" variant="caption">
            Saved
          </Typography>
        </span>
        {onUndo && (
          <Button.Root
            variant="link"
            size="xxsmall"
            aria-label={`Undo the last change to ${label}`}
            onClick={onUndo}
          >
            Undo
          </Button.Root>
        )}
      </span>
    );
  }
  return null;
}

function SaveFailure({ message }: { message: string }) {
  return (
    <div role="alert" className="mt-1.5 flex items-start gap-1 text-error-base">
      <RiErrorWarningFill aria-hidden="true" className="mt-px size-4 shrink-0" />
      <Typography as="p" variant="caption" color="danger">
        {message}
      </Typography>
    </div>
  );
}

function RelationOptionItem<Id extends string>({ option }: { option: RelationOption<Id> }) {
  return (
    <ComboboxItem
      value={option.id}
      label={option.label}
      keywords={option.detail ? [option.detail] : undefined}
      className="flex min-h-8 cursor-[var(--interactive-cursor)] items-center gap-2 rounded-md px-2 py-1 text-paragraph-sm text-text-sub-600 data-highlighted:bg-bg-soft-200 data-highlighted:text-text-strong-950"
    >
      {(state) => (
        <>
          <span className="min-w-0 flex-1 py-0.5">
            <ComboboxItemText className="block">
              {(text) =>
                text.segments.map((segment, index) =>
                  segment.match ? (
                    <mark key={index} className="bg-transparent font-semibold text-primary-base">
                      {segment.text}
                    </mark>
                  ) : (
                    segment.text
                  ),
                )
              }
            </ComboboxItemText>
            {option.detail && (
              <Typography as="span" variant="code" color="muted" className="block">
                {option.detail}
              </Typography>
            )}
          </span>
          <RiCheckLine
            aria-hidden="true"
            className={`size-4 shrink-0 text-primary-base ${state.selected ? "" : "invisible"}`}
          />
        </>
      )}
    </ComboboxItem>
  );
}
